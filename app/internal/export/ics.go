package export

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"strings"
	"time"
	"unicode"

	"aetoxastro/internal/chart"
	"aetoxastro/internal/model"
	"aetoxastro/internal/taksa"
)

// calendarBlock is the length an event takes in a calendar. An ingress is an
// instant, but many calendar programs hide or refuse events without a length.
const calendarBlock = 15 * time.Minute

const (
	icsTime = "20060102T150405Z"
	icsDate = "20060102"
)

// ICS writes the events of a scan as an iCalendar file (RFC 5545). Times are in
// UTC, which every calendar shows in the local time of its user.
func ICS(r Scan) ([]byte, error) {
	if err := r.check(); err != nil {
		return nil, err
	}
	if len(r.Result.Events) == 0 {
		return nil, &Error{Kind: NoEvents, Err: errors.New("the scan found no events")}
	}
	name := personName(r.birth())
	stamp := r.Options.now().UTC().Format(icsTime)
	birth, err := localMoment(r.Result.Natal)
	if err != nil {
		return nil, err
	}

	places, err := r.taksa()
	if err != nil {
		return nil, err
	}

	var c calendar
	c.line("BEGIN:VCALENDAR")
	c.line("VERSION:2.0")
	c.line("PRODID:-//Astro//Transit Scanner//TH")
	c.line("CALSCALE:GREGORIAN")
	c.line("METHOD:PUBLISH")
	c.text("X-WR-CALNAME", "ดาวจร "+shorten(name, titleLength))
	c.text("X-WR-TIMEZONE", birth.Location().String())
	seen := map[string]int{}
	for _, e := range r.events() {
		uid := eventUID(r.Result.Natal, e)
		if seen[uid]++; seen[uid] > 1 { // the same event listed twice
			uid = fmt.Sprintf("%s-%d", uid, seen[uid])
		}
		start := e.Time.UTC()
		c.line("BEGIN:VEVENT")
		c.line("UID:" + uid + "@aetoxastro")
		c.line("DTSTAMP:" + stamp)
		c.line("DTSTART:" + start.Format(icsTime))
		c.line("DTEND:" + start.Add(calendarBlock).Format(icsTime))
		c.text("SUMMARY", eventText(e, "ราศี"))
		c.text("DESCRIPTION", eventDescription(name, e, birth.Location(), places.places(e.Body, e.Time)))
		c.line("TRANSP:TRANSPARENT")
		c.line("END:VEVENT")
	}
	for _, x := range places.inside() { // whole days, because no text gives the hour
		day := x.Time.In(birth.Location())
		c.line("BEGIN:VEVENT")
		c.line("UID:" + changeUID(r.Result.Natal, x) + "@aetoxastro")
		c.line("DTSTAMP:" + stamp)
		c.line("DTSTART;VALUE=DATE:" + day.Format(icsDate))
		c.line("DTEND;VALUE=DATE:" + day.AddDate(0, 0, 1).Format(icsDate))
		c.text("SUMMARY", changeText(x))
		c.text("DESCRIPTION", places.description(name, x))
		c.line("TRANSP:TRANSPARENT")
		c.line("END:VEVENT")
	}
	c.line("END:VCALENDAR")
	return c.Bytes(), nil
}

// eventUID stays the same when the same scan is made again, so a calendar
// updates its events instead of doubling them.
func eventUID(natal model.Chart, e model.TransitEvent) string {
	h := sha256.New()
	fmt.Fprintf(h, "%d|%.4f|%.4f|%s|%s|%d|%d|%d", natal.Moment.Unix(), natal.Birth.Lat, natal.Birth.Lon,
		e.Kind, e.Body, e.Time.Unix(), e.FromSign, e.ToSign)
	return hex.EncodeToString(h.Sum(nil)[:16])
}

func changeUID(natal model.Chart, c taksa.Change) string {
	h := sha256.New()
	fmt.Fprintf(h, "%d|%.4f|%.4f|taksa|%s|%s|%d", natal.Moment.Unix(), natal.Birth.Lat, natal.Birth.Lon, c.Kind, c.Body, c.Time.Unix())
	return hex.EncodeToString(h.Sum(nil)[:16])
}

func (s scanTaksa) description(name string, c taksa.Change) string {
	lines := []string{"ดวงกำเนิด: " + name, "ภูมิเดิมของ" + chart.BodyName(c.Body) + ": " + c.Place + " (" + s.meaning[c.Place] + ")"}
	if c.Centre {
		lines = append(lines, "ปีนี้ตกกลางตาราง ใช้พฤหัสบดีแทน")
	}
	if k := s.kalakini(c); c.Kind == taksa.YearChange && k != "" {
		lines = append(lines, "กาลกิณีจร: "+k)
	}
	if c.Kind == taksa.InnerChange {
		lines = append(lines, "วันที่โดยประมาณ")
	}
	return strings.Join(lines, "\n")
}

func eventDescription(name string, e model.TransitEvent, loc *time.Location, places []string) string {
	at := e.Time.In(loc)
	lines := []string{
		"ดวงกำเนิด: " + name,
		"เวลา: " + longDate(at) + " เวลา " + clock(at) + " " + zoneName(at),
		"ตำแหน่ง: ราศี" + chart.SignName(e.Transit.Sign) + " " + degrees(e.Transit.DegreeInSign) +
			" นักษัตร" + chart.NakshatraName(e.Transit.Nakshatra),
		"เรือนจากลัคนากำเนิด: " + chart.HouseName(e.Transit.House),
	}
	if len(places) > 0 {
		lines = append(lines, "ภูมิทักษา: "+strings.Join(places, ", "))
	}
	if len(e.Aspects) > 0 {
		aspects := make([]string, len(e.Aspects))
		for i, a := range e.Aspects {
			aspects[i] = aspectText(a)
		}
		lines = append(lines, "มุมกับดวงกำเนิด: "+strings.Join(aspects, ", "))
	}
	return strings.Join(lines, "\n")
}

type calendar struct{ bytes.Buffer }

var icsEscapes = strings.NewReplacer(`\`, `\\`, ";", `\;`, ",", `\,`, "\n", `\n`)

func (c *calendar) text(name, value string) {
	value = strings.Map(func(r rune) rune {
		if unicode.IsControl(r) && r != '\n' {
			return -1
		}
		return r
	}, strings.ToValidUTF8(value, ""))
	c.line(name + ":" + icsEscapes.Replace(value))
}

// line folds to 75 bytes without the line break. A continuation starts with a
// space, which counts. A Thai letter and its marks stay together.
func (c *calendar) line(s string) {
	for limit := 75; ; limit = 74 {
		n := cutPoint(s, limit)
		c.WriteString(s[:n])
		c.WriteString("\r\n")
		if s = s[n:]; s == "" {
			return
		}
		c.WriteByte(' ')
	}
}
