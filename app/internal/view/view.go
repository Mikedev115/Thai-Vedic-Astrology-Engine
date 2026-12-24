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
	Rows        []Row          `json:"rows"`        // the planet table, lagna first
	Tables      Tables         `json:"tables"`      // every wheel as a table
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

// Row is one line of the planet table.
type Row struct {
	Body      model.Body `json:"body"`
	Name      string     `json:"name"`
	Numeral   string     `json:"numeral"` // ๑..๙, ๐, ลั
	Sign      string     `json:"sign"`
	Degree    string     `json:"degree"` // 18°18′
	Drekkana  string     `json:"drekkana"`
	Poison    string     `json:"poison"` // ตรียางค์พิษ: พิษนาค, พิษครุฑ, พิษสุนัข, or ""
	Navamsa   string     `json:"navamsa"`
	Nakshatra string     `json:"nakshatra"`
	Rerk      string     `json:"rerk"`
	Pada      int        `json:"pada"`
	House     string     `json:"house"`
	Lordships []string   `json:"lordships"`
	Marks     []Mark     `json:"marks"` // dignities, พักร, ดับ, ตนุลัคน์, ตนุเศษ, เรือนเกณฑ์
}

// Mark is a remark in the last column of the planet table.
type Mark struct {
	Text string `json:"text"`
	Tone string `json:"tone"` // strong, weak or plain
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
	return View{Chart: c, TanuSet: tanuSet, LifePeriods: periods, Rows: rows(c, tanuSet), Tables: TablesOf(c)}, nil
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
		out = append(out, Mark{modern(p.Body, "ปกติ"), plain})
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
	return Mark{d, tone}
}

// modern marks a standard of a planet that no old text knows.
func modern(b model.Body, d string) string {
	if chart.IsModern(b) {
		return d + " (Modern)"
	}
	return d
}

func rows(c model.Chart, tanuSet chart.TanuSet) []Row {
	out := make([]Row, len(c.D1.Placements))
	for i, p := range c.D1.Placements { // the same order in every wheel
		r := Row{
			Body: p.Body, Name: chart.BodyName(p.Body), Numeral: chart.Numeral(p.Body),
			Sign: chart.SignName(p.Sign), Degree: degrees(p.DegreeInSign),
			Drekkana:  chart.SignName(c.D3.Placements[i].Sign),
			Poison:    p.Poison,
			Navamsa:   chart.SignName(c.D9.Placements[i].Sign),
			Nakshatra: chart.NakshatraName(p.Nakshatra), Rerk: chart.RerkName(p.Nakshatra), Pada: p.Pada,
			House: chart.HouseName(p.House), Lordships: []string{},
			Marks: marks(p, tanuSet),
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

func marks(p model.Placement, tanuSet chart.TanuSet) []Mark {
	out := []Mark{}
	add := func(when bool, text, tone string) {
		if when {
			out = append(out, Mark{text, tone})
		}
	}
	for _, d := range p.Dignities {
		out = append(out, dignityMark(p.Body, d))
	}
	// Rahu and Ketu always move backward, so that says nothing about them.
	add(p.Retrograde && p.Body != model.Rahu && p.Body != model.Ketu, "พักร", plain)
	add(p.Combust, "ดับ", weak)
	add(p.Body == tanuSet.LagnaLord, "ตนุลัคน์", plain)
	add(p.Body == tanuSet.Body, "ตนุเศษ", plain)
	add(p.Body != model.Lagna && p.House%3 == 1, "เรือนเกณฑ์", plain)
	return out
}

// degrees cuts to the whole minute, so a planet never shows as 30°00′.
func degrees(x float64) string {
	m := min(int(math.Floor(x*60+1e-6)), 30*60-1)
	return fmt.Sprintf("%d°%02d′", m/60, m%60)
}
