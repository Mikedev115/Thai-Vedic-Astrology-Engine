// Package taksa computes the Thai Taksa (ทักษา / มหาทักษา) reading: the birth
// planet, the eight places with their letters, the yearly count (ทักษาจร) and
// the weighted life periods (ทักษาเสวยอายุ).
//
// Rules, sources and disagreements are written up in docs/calculation-taksa.md.
package taksa

import (
	"errors"
	"fmt"
	"slices"
	"time"

	"aetoxastro/internal/model"
)

// ErrNotTaksaPlanet is returned for a body that is not one of the eight
// planets of Taksa (Ketu, Uranus and the lagna have no seat on the table).
var ErrNotTaksaPlanet = errors.New("taksa: body is not one of the eight Taksa planets")

// seat is one planet on the Taksa table.
type seat struct {
	body    model.Body
	dayName string
	years   int // strength (กำลัง), also the length of its life period
}

// ring is the clockwise order of the table: 1 2 3 4 7 5 8 6.
// Source: Amnat Paksasuk, Wannawithat 13 (2013), pp. 80-82; thaibabyname.com.
var ring = [8]seat{
	{model.Sun, "วันอาทิตย์", 6},
	{model.Moon, "วันจันทร์", 15},
	{model.Mars, "วันอังคาร", 8},
	{model.Mercury, "วันพุธกลางวัน", 17},
	{model.Saturn, "วันเสาร์", 10},
	{model.Jupiter, "วันพฤหัสบดี", 19},
	{model.Rahu, "วันพุธกลางคืน", 12},
	{model.Venus, "วันศุกร์", 21},
}

// places are the eight places in order, counted clockwise from the birth planet.
var places = [8]struct{ name, meaning string }{
	{"บริวาร", "คนใกล้ตัว ครอบครัว คู่ครอง เพื่อน และผู้ที่อยู่ในความดูแล"},
	{"อายุ", "สุขภาพ ความแข็งแรง และการใช้ชีวิตให้ยืนยาว"},
	{"เดช", "อำนาจ ชื่อเสียง เกียรติ และความน่าเกรงขาม"},
	{"ศรี", "เสน่ห์ สิริมงคล โชคลาภ และเงินทอง"},
	{"มูละ", "หลักฐาน ทรัพย์สิน มรดก และรากฐานของครอบครัว"},
	{"อุตสาหะ", "ความขยัน ความพยายาม และงานที่ลงแรงทำ"},
	{"มนตรี", "ผู้ใหญ่ ผู้สนับสนุน และคนที่คอยช่วยเหลือ"},
	{"กาลกิณี", "อุปสรรค ศัตรู ความเสื่อมเสีย และสิ่งที่ควรเลี่ยง"},
}

// weekdayBody is the planet of each weekday, by day.
var weekdayBody = [7]model.Body{
	time.Sunday:    model.Sun,
	time.Monday:    model.Moon,
	time.Tuesday:   model.Mars,
	time.Wednesday: model.Mercury,
	time.Thursday:  model.Jupiter,
	time.Friday:    model.Venus,
	time.Saturday:  model.Saturn,
}

// The clock hours that stand for sunrise and sunset. They are the default
// because Thai texts and calculators state the rule with these fixed hours,
// even when they explain it as "sunrise". ReadTrueSun uses the real sun instead.
const (
	DayStartHour   = 6
	NightStartHour = 18
)

// DayStart is the conventional start of the astrological day, 06:00 on the
// calendar date of t, in the timezone of t.
func DayStart(t time.Time) time.Time { return atHour(t, DayStartHour) }

// NightStart is the conventional start of the night, 18:00 on the calendar
// date of t, in the timezone of t.
func NightStart(t time.Time) time.Time { return atHour(t, NightStartHour) }

func atHour(t time.Time, hour int) time.Time {
	y, m, d := t.Date()
	return time.Date(y, m, d, hour, 0, 0, 0, t.Location())
}

// Read returns the Taksa reading for a birth. Both times are in the timezone
// of the birth place, and sunrise is the one on the calendar date of the birth.
//
// Pass DayStart(localBirth), or a zero sunrise, for the default 06:00 rule.
// Wednesday night starts at 18:00 here; use ReadTrueSun for a real sunset.
func Read(localBirth, sunrise time.Time) (model.Taksa, error) {
	if sunrise.IsZero() {
		sunrise = DayStart(localBirth)
	}
	return read(localBirth, sunrise, NightStart(localBirth))
}

// ReadTrueSun is Read with the real sunrise and sunset at the birth place as
// the edges of the day. It fails where the sun does not rise or set that day.
func ReadTrueSun(localBirth time.Time, lat, lon float64) (model.Taksa, error) {
	sunrise, err := Sunrise(localBirth, lat, lon)
	if err != nil {
		return model.Taksa{}, err
	}
	sunset, err := Sunset(localBirth, lat, lon)
	if err != nil {
		return model.Taksa{}, err
	}
	return read(localBirth, sunrise, sunset)
}

func read(birth, sunrise, nightStart time.Time) (model.Taksa, error) {
	if birth.IsZero() {
		return model.Taksa{}, errors.New("taksa: birth time is empty")
	}
	by, bm, bd := birth.Date()
	sy, sm, sd := sunrise.In(birth.Location()).Date()
	if by != sy || bm != sm || bd != sd {
		return model.Taksa{}, fmt.Errorf("taksa: sunrise is on %04d-%02d-%02d but the birth is on %04d-%02d-%02d",
			sy, sm, sd, by, bm, bd)
	}

	// Before sunrise the previous astrological day is still running.
	before := birth.Before(sunrise)
	day := birth.Weekday()
	if before {
		day = (day + 6) % 7
	}
	body := weekdayBody[day]
	// The night of Wednesday belongs to Rahu, up to sunrise on Thursday.
	if day == time.Wednesday && (before || !birth.Before(nightStart)) {
		body = model.Rahu
	}

	natal, err := Places(body)
	if err != nil {
		return model.Taksa{}, err
	}
	ages, err := Ages(body, DefaultCycle)
	if err != nil {
		return model.Taksa{}, err
	}
	return model.Taksa{
		BirthBody:     body,
		BirthDayName:  ring[ringIndex(body)].dayName,
		BeforeSunrise: before,
		Places:        natal,
		Ages:          ages,
	}, nil
}

// Places returns the eight places with the given planet at บริวาร.
// With the birth planet it is the natal table (ทักษาเดิม). With the planet of
// one year from Ages it is the table of that year (ทักษาจร).
func Places(first model.Body) ([]model.TaksaPlace, error) {
	start := ringIndex(first)
	if start < 0 {
		return nil, fmt.Errorf("%w: %q", ErrNotTaksaPlanet, first)
	}
	out := make([]model.TaksaPlace, len(places))
	for i, p := range places {
		body := ring[(start+i)%len(ring)].body
		out[i] = model.TaksaPlace{
			Name:    p.name,
			Body:    body,
			Letters: slices.Clone(letters[body]),
			Meaning: p.meaning,
		}
	}
	return out, nil
}

// ringIndex returns the seat of a body on the table, or -1.
func ringIndex(b model.Body) int {
	return slices.IndexFunc(ring[:], func(s seat) bool { return s.body == b })
}
