// Package view makes one chart ready to read: the numbers of the chart with the
// Thai texts and marks of the planet table. The screen and the exported JSON both
// use it, so they cannot differ.
package view

import (
	"fmt"
	"math"
	"slices"

	"aetoxastro/internal/chart"
	"aetoxastro/internal/model"
	"aetoxastro/internal/taksa"
)

// View is one chart, ready to show.
type View struct {
	Chart       model.Chart    `json:"chart"`
	TanuSet     chart.TanuSet  `json:"tanuSet"`     // of D1
	LifePeriods []taksa.Period `json:"lifePeriods"` // ทักษาเสวยอายุ, ages in years; empty without Taksa
	Rows        []Row          `json:"rows"`        // the planet table of D1, lagna first
	Divided     Divided        `json:"divided"`     // the planet table of the other wheels
	Tables      Tables         `json:"tables"`      // every wheel as a table
}

// Divided holds the planet table of D3 and of D9, in the order of View.Rows.
type Divided struct {
	D3 []Row `json:"d3"`
	D9 []Row `json:"d9"`
}

// Tables holds one table for each wheel.
type Tables struct {
	D1 WheelTable `json:"d1"`
	D3 WheelTable `json:"d3"`
	D9 WheelTable `json:"d9"`
}

// WheelTable is one wheel in words: where everything stands, and who rules what.
type WheelTable struct {
	Rows   []WheelRow `json:"rows"`   // lagna, model.Planets, then model.Extras
	Houses []HouseRow `json:"houses"` // 1 to 12
}

// WheelRow is one body in one wheel.
type WheelRow struct {
	Body      model.Body `json:"body"`
	Name      string     `json:"name"`
	Numeral   string     `json:"numeral"`
	Sign      string     `json:"sign"`
	Degree    string     `json:"degree"` // D1 only; the degrees of D3 and D9 are not real ones
	House     int        `json:"house"`
	HouseName string     `json:"houseName"`
	Lords     []string   `json:"lords"`  // the rulers of the house it stands in
	Status    []Mark     `json:"status"` // ปกติ when a planet holds no standard; empty for ลัคนา and ทศมลัคนา
	Poison    string     `json:"poison"` // D3 only
}

// HouseRow is one house of one wheel.
type HouseRow struct {
	House int      `json:"house"`
	Name  string   `json:"name"`
	Sign  string   `json:"sign"`
	Lords []string `json:"lords"`
}

// Row is one line of the planet table of one wheel. Sign, degree, house,
// lordships and marks are those of the wheel; the rest belongs to the birth.
type Row struct {
	Body      model.Body `json:"body"`
	Name      string     `json:"name"`
	Numeral   string     `json:"numeral"` // ๑..๙, ๐, ลั
	Sign      string     `json:"sign"`
	Degree    string     `json:"degree"` // 18°18′; in D3 and D9 the stretched one, as on the dial
	Drekkana  string     `json:"drekkana"`
	Poison    string     `json:"poison"`    // ตรียางค์พิษ: พิษนาค, พิษครุฑ, พิษสุนัข, or ""; always "" in D9
	PoisonWhy string     `json:"poisonWhy"` // which decanate it is, "" without Poison
	Navamsa   string     `json:"navamsa"`
	Nakshatra string     `json:"nakshatra"`
	Rerk      string     `json:"rerk"`
	Pada      int        `json:"pada"`
	House     string     `json:"house"`
	Lordships []string   `json:"lordships"`
	Marks     []Mark     `json:"marks"` // dignities, พักร, ดับ, ตนุลัคน์, ตนุเศษ (D1 only), เรือนเกณฑ์
}

// Mark is a remark in the last column of the planet table.
type Mark struct {
	Text string `json:"text"`
	Tone string `json:"tone"`          // strong, weak or plain
	Why  string `json:"why,omitempty"` // the rule that gave it, in the planet table only
}

// Of reads a complete chart.
func Of(c model.Chart) (View, error) {
	tanuSet, err := chart.FindTanuSet(c.D1)
	if err != nil {
		return View{}, err
	}
	periods := []taksa.Period{}
	if c.Taksa != nil {
		if periods, err = taksa.LifePeriods(c.Taksa.BirthBody); err != nil {
			return View{}, err
		}
	}
	v := View{Chart: c, TanuSet: tanuSet, LifePeriods: periods, Rows: rows(c, c.D1, tanuSet), Tables: TablesOf(c)}
	for _, w := range []struct {
		from model.Division
		to   *[]Row
	}{{c.D3, &v.Divided.D3}, {c.D9, &v.Divided.D9}} {
		// Only the lagna lord: ตนุเศษ is counted in D1.
		set, err := chart.FindTanuSet(w.from)
		if err != nil {
			return View{}, err
		}
		set.Body = ""
		*w.to = rows(c, w.from, set)
	}
	return v, nil
}

// TablesOf reads the three wheels of a chart as tables.
func TablesOf(c model.Chart) Tables {
	poison := map[model.Body]string{}
	for _, p := range c.D1.Placements {
		poison[p.Body] = p.Poison
	}
	return Tables{D1: wheelTable(c.D1, nil), D3: wheelTable(c.D3, poison), D9: wheelTable(c.D9, nil)}
}

func wheelTable(d model.Division, poison map[model.Body]string) WheelTable {
	var t WheelTable
	for _, p := range slices.Concat(d.Placements, d.Extras) {
		r := WheelRow{
			Body: p.Body, Name: chart.BodyName(p.Body), Numeral: chart.Numeral(p.Body),
			Sign: chart.SignName(p.Sign), House: p.House, HouseName: chart.HouseName(p.House),
			Lords: lords(p.Sign), Status: status(p), Poison: poison[p.Body],
		}
		if d.Name == "D1" {
			r.Degree = degrees(p.DegreeInSign)
		}
		t.Rows = append(t.Rows, r)
	}
	for h := 1; h <= 12; h++ {
		sign := (d.LagnaSign+h-2)%12 + 1
		t.Houses = append(t.Houses, HouseRow{House: h, Name: chart.HouseName(h), Sign: chart.SignName(sign), Lords: lords(sign)})
	}
	return t
}

func lords(sign int) []string {
	out := []string{}
	for _, b := range chart.SignLords(sign) {
		out = append(out, chart.BodyName(b))
	}
	return out
}

// status is what the standards say of a body, and nothing else.
func status(p model.Placement) []Mark {
	out := []Mark{}
	if p.Body != model.Lagna && p.Body != model.Tenth && !slices.ContainsFunc(p.Dignities, isStandard) {
		out = append(out, Mark{Text: modern(p.Body, "ปกติ"), Tone: plain})
	}
	for _, d := range p.Dignities {
		out = append(out, dignityMark(p.Body, d))
	}
	return out
}

func isStandard(d string) bool { return d != chart.Vargottama }

func dignityMark(b model.Body, d string) Mark {
	tone, ok := tones[d]
	if !ok {
		tone = plain
	}
	if isStandard(d) {
		d = modern(b, d)
	}
	return Mark{Text: d, Tone: tone}
}

// modern marks a standard of a planet that no old text knows.
func modern(b model.Body, d string) string {
	if chart.IsModern(b) {
		return d + " (Modern)"
	}
	return d
}

// rows reads the planet table of d, one of the wheels of c. set is that of the
// wheel; its Body is empty where ตนุเศษ is not to be marked.
func rows(c model.Chart, d model.Division, set chart.TanuSet) []Row {
	out := make([]Row, len(d.Placements))
	for i, p := range d.Placements { // the same order in every wheel
		r := Row{
			Body: p.Body, Name: chart.BodyName(p.Body), Numeral: chart.Numeral(p.Body),
			Sign: chart.SignName(p.Sign), Degree: degrees(p.DegreeInSign),
			Drekkana:  chart.SignName(c.D3.Placements[i].Sign),
			Navamsa:   chart.SignName(c.D9.Placements[i].Sign),
			Nakshatra: chart.NakshatraName(p.Nakshatra), Rerk: chart.RerkName(p.Nakshatra), Pada: p.Pada,
			House: chart.HouseName(p.House), Lordships: []string{},
			Marks: marks(p, set),
		}
		if d.Name != "D9" { // it is a decanate, so it says nothing about D9
			if r.Poison = c.D1.Placements[i].Poison; r.Poison != "" {
				r.PoisonWhy = chart.PoisonReason(c.D1.Placements[i].Longitude)
			}
		}
		for _, h := range p.Lordships {
			r.Lordships = append(r.Lordships, chart.HouseName(h))
		}
		out[i] = r
	}
	return out
}

const (
	strong = "strong"
	weak   = "weak"
	plain  = "plain"
)

// tones of the dignities; those not listed are plain.
var tones = map[string]string{
	chart.Kaset: strong, chart.Uj: strong, chart.MahaUj: strong, chart.MahaJak: strong,
	chart.RachaChok: strong,
	chart.Moola:     strong, chart.Vargottama: strong,
	chart.Pra: weak, chart.Nij: weak, chart.MahaNij: weak,
}

func marks(p model.Placement, set chart.TanuSet) []Mark {
	out := []Mark{}
	add := func(when bool, text, tone, why string) {
		if when {
			out = append(out, Mark{text, tone, why})
		}
	}
	for _, d := range p.Dignities {
		m := dignityMark(p.Body, d)
		m.Why = chart.DignityReason(p.Body, p.Sign, d)
		out = append(out, m)
	}
	// Rahu and Ketu always move backward, so that says nothing about them.
	add(p.Retrograde && p.Body != model.Rahu && p.Body != model.Ketu, "พักร", plain, "เดินถอยหลังในเวลาเกิด")
	add(p.Combust, "ดับ", weak, chart.CombustReason(p.Body, p.Retrograde))
	add(p.Body == set.LagnaLord, "ตนุลัคน์", plain, "เป็นเจ้าเรือนของราศีลัคนา ("+chart.SignName(set.LagnaSign)+")")
	add(p.Body == set.Body, "ตนุเศษ", plain, fmt.Sprintf("%d × %d = %d หารด้วย 7 เหลือเศษ %d", set.FirstCount, set.SecondCount, set.Product, set.Remainder))
	add(p.Body != model.Lagna && p.House%3 == 1, "เรือนเกณฑ์", plain, fmt.Sprintf("อยู่เรือนที่ %d (เรือนเกณฑ์คือ 1 4 7 10)", p.House))
	return out
}

// Degrees writes degrees in a sign as everywhere in the program: 18°18′.
func Degrees(x float64) string { return degrees(x) }

// degrees cuts to the whole minute, so a planet never shows as 30°00′.
func degrees(x float64) string {
	m := min(int(math.Floor(x*60+1e-6)), 30*60-1)
	return fmt.Sprintf("%d°%02d′", m/60, m%60)
}
