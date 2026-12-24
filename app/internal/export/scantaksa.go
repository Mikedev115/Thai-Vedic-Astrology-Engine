package export

import (
	"fmt"
	"slices"
	"time"

	"aetoxastro/internal/chart"
	"aetoxastro/internal/model"
	"aetoxastro/internal/taksa"
)

// scanTaksa reads the Taksa of a person along a scan: what changes, and which
// places a moving planet holds at a moment.
type scanTaksa struct {
	natal   *model.Taksa // nil when the chart has none
	birth   time.Time    // in the birth timezone
	changes []taksa.Change
	from    time.Time
	meaning map[string]string // of each place
}

func (r Scan) taksa() (scanTaksa, error) {
	s := scanTaksa{natal: r.Result.Natal.Taksa, changes: []taksa.Change{}, from: r.Result.Request.From, meaning: map[string]string{}}
	if s.natal == nil || len(s.natal.Places) == 0 {
		s.natal = nil
		return s, nil
	}
	var err error
	if s.birth, err = localMoment(r.Result.Natal); err != nil {
		return s, err
	}
	if s.changes, err = taksa.Changes(*s.natal, s.birth, s.from, r.Result.Request.To); err != nil {
		return s, badInput(err)
	}
	for _, p := range s.natal.Places {
		s.meaning[p.Name] = p.Meaning
	}
	return s, nil
}

// inside are the changes of the scanned time, without what already ran.
func (s scanTaksa) inside() []taksa.Change {
	return slices.DeleteFunc(slices.Clone(s.changes), func(c taksa.Change) bool { return c.Time.Before(s.from) })
}

// places are the natal place of a planet and the one it has in the year of life
// at a moment. Ketu and Uranus have none: they are not on the Taksa table.
func (s scanTaksa) places(b model.Body, at time.Time) []string {
	if s.natal == nil {
		return nil
	}
	var out []string
	if p := placeOf(s.natal.Places, b); p != "" {
		out = append(out, "เดิม"+p)
	}
	if p := placeOf(s.year(at), b); p != "" {
		out = append(out, "จร"+p)
	}
	return out
}

// year is the table of the year of life at a moment, empty before the birth.
func (s scanTaksa) year(at time.Time) []model.TaksaPlace {
	if at.Before(s.birth) {
		return nil
	}
	age := fullYears(s.birth, at.In(s.birth.Location())) + 1
	for _, a := range s.natal.Ages {
		if a.Age == age {
			places, _ := taksa.Places(a.Body)
			return places
		}
	}
	return nil
}

func placeOf(places []model.TaksaPlace, b model.Body) string {
	for _, p := range places {
		if p.Body == b {
			return p.Name
		}
	}
	return ""
}

// kalakini is the planet to be careful with in the year that starts with c.
func (s scanTaksa) kalakini(c taksa.Change) string {
	for _, p := range s.year(c.Time) {
		if p.Name == "กาลกิณี" {
			return chart.BodyName(p.Body)
		}
	}
	return ""
}

// changeName is what a change is about, without the planet.
func changeName(c taksa.Change) string {
	switch c.Kind {
	case taksa.YearChange:
		return fmt.Sprintf("ทักษาจร อายุย่าง %d", c.Age)
	case taksa.LifeChange:
		return "ดาวเสวยอายุ"
	}
	return "ดาวแทรก"
}

func changeText(c taksa.Change) string {
	return changeName(c) + " เปลี่ยนเป็น" + chart.BodyName(c.Body)
}

func (s scanTaksa) section() section {
	t := table{Class: "taksa-changes", Head: []string{"เริ่ม", "ทักษา", "ดาว", "ภูมิเดิม", "ความหมายของภูมิ"}}
	for _, c := range s.changes {
		name, body := text(changeName(c)), planet(c.Body)
		if c.Time.Before(s.from) {
			name.Note = "มีผลอยู่แล้วเมื่อเริ่มช่วงนี้"
		}
		if c.Centre {
			body.Note = "ตกกลางตาราง ใช้พฤหัสบดีแทน"
		}
		meaning := text(s.meaning[c.Place])
		if k := s.kalakini(c); c.Kind == taksa.YearChange && k != "" {
			meaning.Note = "กาลกิณีจรคือ" + k
		}
		t.add(text(shortDate(c.Time.In(s.birth.Location()))), name, body, text(c.Place), meaning)
	}
	return tableSection("ทักษาในช่วงนี้", "ภูมิเดิมนับจากวันเกิด ภูมิจรนับจากอายุย่างและเปลี่ยนทุกวันเกิด วันที่ของดาวแทรกเป็นวันโดยประมาณ", t, "ไม่มีข้อมูลทักษา")
}
