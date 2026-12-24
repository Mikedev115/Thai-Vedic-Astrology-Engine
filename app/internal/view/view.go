// Package view makes one chart ready to read: the numbers of the chart with the
// Thai texts and marks of the planet table. The screen and the exported JSON both
// use it, so they cannot differ.
package view

import (
	"fmt"
	"math"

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
}

// Row is one line of the planet table.
type Row struct {
	Body      model.Body `json:"body"`
	Name      string     `json:"name"`
	Numeral   string     `json:"numeral"` // ๑..๙, ๐, ลั
	Sign      string     `json:"sign"`
	Degree    string     `json:"degree"` // 18°18′
	Drekkana  string     `json:"drekkana"`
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
	return View{Chart: c, TanuSet: tanuSet, LifePeriods: periods, Rows: rows(c, tanuSet)}, nil
}

func rows(c model.Chart, tanuSet chart.TanuSet) []Row {
	out := make([]Row, len(c.D1.Placements))
	for i, p := range c.D1.Placements { // the same order in every wheel
		r := Row{
			Body: p.Body, Name: chart.BodyName(p.Body), Numeral: chart.Numeral(p.Body),
			Sign: chart.SignName(p.Sign), Degree: degrees(p.DegreeInSign),
			Drekkana:  chart.SignName(c.D3.Placements[i].Sign),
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
	chart.RachaChok: strong, chart.UjWilat: strong, chart.UjPhimuk: strong,
	chart.Moola: strong, chart.Vargottama: strong,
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
		tone, ok := tones[d]
		if !ok {
			tone = plain
		}
		add(true, d, tone)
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
