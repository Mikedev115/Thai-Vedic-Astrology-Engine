package main

import (
	"slices"

	"aetoxastro/internal/chart"
	"aetoxastro/internal/export"
	"aetoxastro/internal/model"
	"aetoxastro/internal/reading"
	"aetoxastro/internal/view"
)

// ChartView is one chart, ready to show, see internal/view.
type ChartView = view.View

// CompareView is the compatibility of two charts, A being the groom.
type CompareView struct {
	A       ChartView        `json:"a"`
	B       ChartView        `json:"b"`
	Score   chart.Ashtakoota `json:"score"`
	Aspects []model.Aspect   `json:"aspects"`
}

// Names are the Thai names the UI shows.
type Names struct {
	Signs      []string              `json:"signs"`      // 12
	Houses     []string              `json:"houses"`     // 12
	Nakshatras []string              `json:"nakshatras"` // 27
	Rerks      []string              `json:"rerks"`      // 9
	Bodies     map[model.Body]string `json:"bodies"`
	Numerals   map[model.Body]string `json:"numerals"`
}

func allNames() Names {
	n := Names{Bodies: map[model.Body]string{}, Numerals: map[model.Body]string{}}
	for i := 1; i <= 12; i++ {
		n.Signs = append(n.Signs, chart.SignName(i))
		n.Houses = append(n.Houses, chart.HouseName(i))
	}
	for i := 1; i <= 27; i++ {
		n.Nakshatras = append(n.Nakshatras, chart.NakshatraName(i))
	}
	for i := 1; i <= 9; i++ { // they repeat after nine
		n.Rerks = append(n.Rerks, chart.RerkName(i))
	}
	for _, body := range slices.Concat([]model.Body{model.Lagna}, model.Planets, model.Extras) {
		n.Bodies[body], n.Numerals[body] = chart.BodyName(body), chart.Numeral(body)
	}
	return n
}

func read(b model.BirthData) (ChartView, error) {
	c, err := reading.Of(b)
	if err != nil {
		return ChartView{}, err
	}
	return view.Of(c)
}

func compare(a, b model.BirthData) (CompareView, error) {
	first, err := read(a)
	if err != nil {
		return CompareView{}, about("ดวงที่หนึ่ง", err)
	}
	second, err := read(b)
	if err != nil {
		return CompareView{}, about("ดวงที่สอง", err)
	}
	// The report makes the score and the aspects, so the screen and the file
	// cannot differ.
	pair, err := export.NewCompatibility(first.Chart, second.Chart, export.Options{})
	if err != nil {
		return CompareView{}, err
	}
	return CompareView{A: first, B: second, Score: pair.Score, Aspects: pair.Aspects}, nil
}
