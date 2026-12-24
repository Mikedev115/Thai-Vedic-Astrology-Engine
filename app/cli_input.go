package main

import (
	"errors"
	"fmt"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"time"

	"aetoxastro/internal/chart"
	"aetoxastro/internal/engine"
	"aetoxastro/internal/model"
	"aetoxastro/internal/places"
	"aetoxastro/internal/store"
)

// This file reads what is typed on the command line: people, places, dates and
// planets. Nothing is guessed: what can mean two things is an error that lists
// them.

const buddhist = 543 // years ahead of CE

var (
	datePart  = `\d{1,4}[-/]\d{1,2}[-/]\d{1,4}`
	clockPart = `\d{1,2}[:.]\d{2}`

	birthText = regexp.MustCompile(`^(?:(.*\S)\s+)?(` + datePart + `)[\sT]+(` + clockPart + `)(?:\s*น\.?)?$`)
	whenText  = regexp.MustCompile(`^(` + datePart + `)(?:[\sT]+(` + clockPart + `)(?:\s*น\.?)?)?$`)
	pointText = regexp.MustCompile(`^(.*?)\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*,\s*([A-Za-z][\w+\-/]*)$`)
	spanText  = regexp.MustCompile(`^(\d{1,4})([dmy])$`)
	onlyID    = regexp.MustCompile(`^\d+$`)
)

// arabic replaces Thai digits, which a date or a time can be typed with.
func arabic(s string) string {
	return strings.TrimSpace(strings.Map(func(r rune) rune {
		if r >= '๐' && r <= '๙' {
			return r - '๐' + '0'
		}
		return r
	}, s))
}

// parseDate reads 2533-05-14 or 14/5/2533. The year is a Buddhist one, as on the
// screen, unless ce is set. A year too small for that can only be CE.
func parseDate(s string, ce bool) (year, month, day int, err error) {
	bad := say("อ่านวันที่ “" + s + "” ไม่ได้ ใช้รูปแบบ 2533-05-14 หรือ 14/5/2533")
	parts := strings.FieldsFunc(arabic(s), func(r rune) bool { return r == '-' || r == '/' })
	if len(parts) != 3 {
		return 0, 0, 0, bad
	}
	switch {
	case len(parts[0]) == 4 && len(parts[2]) <= 2:
	case len(parts[2]) == 4 && len(parts[0]) <= 2:
		parts[0], parts[2] = parts[2], parts[0]
	default:
		return 0, 0, 0, bad
	}
	var n [3]int
	for i, p := range parts {
		if n[i], err = strconv.Atoi(p); err != nil {
			return 0, 0, 0, bad
		}
	}
	if !ce && n[0] >= engine.MinYear+buddhist {
		n[0] -= buddhist
	}
	return n[0], n[1], n[2], nil
}

func parseClock(s string) (hour, minute int, err error) {
	h, m, ok := strings.Cut(strings.ReplaceAll(arabic(s), ".", ":"), ":")
	hour, errH := strconv.Atoi(h)
	minute, errM := strconv.Atoi(m)
	if !ok || errH != nil || errM != nil || len(m) != 2 || hour < 0 || hour > 23 || minute < 0 || minute > 59 {
		return 0, 0, say("อ่านเวลา “" + s + "” ไม่ได้ ใช้รูปแบบ 08:30")
	}
	return hour, minute, nil
}

// dayTime is the time of day a date without a clock time means.
type dayTime int

const (
	dayStart dayTime = iota
	dayEnd
)

// parseWhen reads a moment: now, a date with or without a time in the given
// timezone, or an exact ISO time such as those in the JSON output, always CE.
func parseWhen(s, zone string, ce bool, now time.Time, whole dayTime) (time.Time, error) {
	s = arabic(s)
	if s == "now" || s == "ตอนนี้" {
		return now.UTC().Truncate(time.Minute), nil
	}
	if t, err := time.Parse(time.RFC3339, s); err == nil {
		return t.UTC(), nil
	}
	m := whenText.FindStringSubmatch(s)
	if m == nil {
		return time.Time{}, say("อ่านวันเวลา “" + s + "” ไม่ได้ ใช้รูปแบบ \"2569-12-25 14:30\", 25/12/2569 หรือ now")
	}
	b := model.BirthData{Timezone: zone}
	var err error
	if b.Year, b.Month, b.Day, err = parseDate(m[1], ce); err != nil {
		return time.Time{}, err
	}
	if m[2] != "" {
		if b.Hour, b.Minute, err = parseClock(m[2]); err != nil {
			return time.Time{}, err
		}
		return engine.Moment(b)
	}
	return wholeDay(b, whole)
}

// wholeDay is the first or the last minute of a day. In some timezones the clocks
// have been moved over midnight, so the day starts later.
func wholeDay(b model.BirthData, whole dayTime) (time.Time, error) {
	first, step := 0, 1
	if whole == dayEnd {
		first, step = 24*60-1, -1
	}
	for i := first; ; i += step {
		b.Hour, b.Minute = i/60, i%60
		t, err := engine.Moment(b)
		if !errors.Is(err, engine.ErrNoSuchTime) || i == 24*60-1-first {
			return t, err
		}
	}
}

// addSpan moves a local date by 30d, 3m or 1y. The 31st becomes the last day of a
// shorter month.
func addSpan(from time.Time, span string) (time.Time, error) {
	m := spanText.FindStringSubmatch(arabic(span))
	if m == nil {
		return time.Time{}, say("อ่านช่วงเวลา “" + span + "” ไม่ได้ ใช้รูปแบบ 30d, 3m หรือ 1y")
	}
	n, _ := strconv.Atoi(m[1])
	months := n
	switch m[2] {
	case "d":
		return from.AddDate(0, 0, n), nil
	case "y":
		months = 12 * n
	}
	first := time.Date(from.Year(), from.Month()+time.Month(months), 1, 0, 0, 0, 0, time.UTC)
	last := first.AddDate(0, 1, -1).Day()
	return time.Date(first.Year(), first.Month(), min(from.Day(), last), from.Hour(), from.Minute(), 0, 0, from.Location()), nil
}

// parsePlace fills in a place of birth: a district or province of Thailand, or
// coordinates with their timezone and a name of one's own before them.
func parsePlace(s string, b *model.BirthData) error {
	s = strings.TrimSpace(s)
	if m := pointText.FindStringSubmatch(s); m != nil {
		lat, _ := strconv.ParseFloat(m[2], 64)
		lon, _ := strconv.ParseFloat(m[3], 64)
		b.Place, b.Lat, b.Lon, b.Timezone = m[1], lat, lon, m[4]
		return nil
	}
	found := places.Match(s)
	switch len(found) {
	case 0:
		return say("ไม่พบสถานที่ “" + s + "” ในไทย ลองค้นด้วยคำสั่ง places หรือใส่พิกัดกับเขตเวลา เช่น \"London 51.5074,-0.1278,Europe/London\"")
	case 1:
		p := found[0]
		b.Place, b.Lat, b.Lon, b.Timezone = p.Name, p.Lat, p.Lon, p.Timezone
		return nil
	}
	var names []string
	for _, p := range found {
		names = append(names, p.Name+" "+p.Province)
	}
	return say("สถานที่ “" + s + "” ตรงกับหลายแห่ง กรุณาใส่ให้ชัด:\n" + bullets(names))
}

func bullets(list []string) string {
	const most = 10
	rest := ""
	if len(list) > most {
		rest = fmt.Sprintf("\n  และอีก %d รายการ", len(list)-most)
		list = list[:most]
	}
	return "  " + strings.Join(list, "\n  ") + rest
}

// parseBirth reads "สมชาย 14/5/2533 08:30 @ปัว น่าน"; the name can be left out.
func parseBirth(s string, ce bool) (model.BirthData, error) {
	at := strings.LastIndex(s, "@")
	if at < 0 {
		return model.BirthData{}, say("ข้อมูลเกิดต้องมีสถานที่หลังเครื่องหมาย @ เช่น \"14/5/2533 08:30 @เมืองเชียงใหม่\"")
	}
	m := birthText.FindStringSubmatch(strings.TrimSpace(s[:at]))
	if m == nil {
		// Thai digits in the date, but not in the name.
		if m = birthText.FindStringSubmatch(arabic(s[:at])); m == nil {
			return model.BirthData{}, say("อ่านข้อมูลเกิด “" + s + "” ไม่ได้ ใช้รูปแบบ \"ชื่อ 14/5/2533 08:30 @เมืองเชียงใหม่\" (ไม่ใส่ชื่อก็ได้)")
		}
	}
	b := model.BirthData{Name: m[1]}
	var err error
	if b.Year, b.Month, b.Day, err = parseDate(m[2], ce); err != nil {
		return model.BirthData{}, err
	}
	if b.Hour, b.Minute, err = parseClock(m[3]); err != nil {
		return model.BirthData{}, err
	}
	return b, parsePlace(s[at+1:], &b)
}

// person is somebody named on the command line: the number or the name of a
// saved chart, or birth data with an @.
func (c *cli) person(s string, ce bool) (model.BirthData, error) {
	s = strings.TrimSpace(s)
	switch {
	case onlyID.MatchString(s):
		return c.saved(s)
	case strings.Contains(s, "@"), whenText.MatchString(arabic(s)), birthText.MatchString(arabic(s)):
		return parseBirth(s, ce)
	case s == "":
		return model.BirthData{}, store.ErrName
	}
	list, err := c.app.People(s)
	if err != nil {
		return model.BirthData{}, err
	}
	// The search also looks at the places.
	list = slices.DeleteFunc(list, func(b model.BirthData) bool {
		return !strings.Contains(strings.ToLower(b.Name), strings.ToLower(s))
	})
	var same []model.BirthData
	for _, b := range list {
		if strings.EqualFold(b.Name, s) {
			same = append(same, b)
		}
	}
	if len(same) > 0 {
		list = same
	}
	switch len(list) {
	case 0:
		return model.BirthData{}, say("ไม่พบ “" + s + "” ในคลังดวง ดูรายชื่อด้วยคำสั่ง people หรือใส่ข้อมูลเกิด เช่น \"14/5/2533 08:30 @เมืองเชียงใหม่\"")
	case 1:
		return list[0], nil
	}
	var names []string
	for _, b := range list {
		names = append(names, fmt.Sprintf("%d  %s  %s", b.ID, b.Name, birthClock(b)))
	}
	return model.BirthData{}, say("ชื่อ “" + s + "” ตรงกับหลายดวง กรุณาใช้เลขหน้าชื่อ:\n" + bullets(names))
}

// saved is the chart with a number.
func (c *cli) saved(s string) (model.BirthData, error) {
	id, err := strconv.ParseInt(s, 10, 64)
	if err != nil || id < 1 {
		return model.BirthData{}, usageError("เลขของดวงต้องเป็นตัวเลขจากคำสั่ง people ไม่ใช่ “" + s + "”")
	}
	return call(c.app, "person", func() (model.BirthData, error) {
		charts, err := c.app.openCharts()
		if err != nil {
			return model.BirthData{}, err
		}
		return charts.Get(c.app.ctx, id)
	})
}

// parseBodies reads planets by their English name, Thai name or numeral. An empty
// text means all of them but the Moon, as on the screen.
func parseBodies(s string) ([]model.Body, error) {
	if strings.TrimSpace(s) == "" {
		return slices.DeleteFunc(slices.Clone(model.Planets), func(b model.Body) bool { return b == model.Moon }), nil
	}
	if strings.EqualFold(strings.TrimSpace(s), "all") {
		return model.Planets, nil
	}
	chosen := map[model.Body]bool{}
	for _, word := range strings.Split(s, ",") {
		word = strings.TrimSpace(word)
		i := slices.IndexFunc(model.Planets, func(b model.Body) bool {
			return strings.EqualFold(string(b), word) || chart.BodyName(b) == word || arabic(chart.Numeral(b)) == arabic(word)
		})
		if i < 0 {
			return nil, usageError("ไม่รู้จักดาว “" + word + "” ใช้ชื่ออังกฤษ ชื่อไทย หรือเลขดาว: " + strings.Join(textsOf(model.Planets), ","))
		}
		chosen[model.Planets[i]] = true
	}
	return slices.DeleteFunc(slices.Clone(model.Planets), func(b model.Body) bool { return !chosen[b] }), nil
}

// parseNames checks a list such as "yogas,taksa" against the names there are. An
// empty text gives nil, which means everything.
func parseNames[T ~string](flag, s string, known []T) ([]string, error) {
	if strings.TrimSpace(s) == "" {
		return nil, nil
	}
	var out []string
	for _, word := range strings.Split(s, ",") {
		word = strings.TrimSpace(word)
		i := slices.IndexFunc(known, func(k T) bool { return strings.EqualFold(string(k), word) })
		if i < 0 {
			return nil, usageError("--" + flag + " ไม่มี “" + word + "” เลือกได้จาก " + strings.Join(textsOf(known), ","))
		}
		out = append(out, string(known[i]))
	}
	return out, nil
}

// birthClock and momentText write dates the way they can be typed again.
func birthClock(b model.BirthData) string {
	return fmt.Sprintf("%d/%d/%d %02d:%02d", b.Day, b.Month, b.Year+buddhist, b.Hour, b.Minute)
}

func momentText(t time.Time) string {
	return fmt.Sprintf("%d/%d/%d %02d:%02d", t.Day(), int(t.Month()), t.Year()+buddhist, t.Hour(), t.Minute())
}
