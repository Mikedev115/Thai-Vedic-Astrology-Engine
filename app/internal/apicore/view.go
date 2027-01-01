package apicore

import (
	"slices"

	"aetoxastro/internal/chart"
	"aetoxastro/internal/export"
	"aetoxastro/internal/model"
	"aetoxastro/internal/reading"
)

// AllNames builds the Thai names the UI shows.
func AllNames() Names {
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

// Read calculates one chart.
func Read(b model.BirthData) (ChartView, error) {
	c, err := reading.Of(b)
	if err != nil {
		return ChartView{}, err
	}
	return viewOf(c)
}

// Compare reads the compatibility of two charts.
func Compare(a, b model.BirthData) (CompareView, error) {
	first, err := Read(a)
	if err != nil {
		return CompareView{}, About("ดวงที่หนึ่ง", err)
	}
	second, err := Read(b)
	if err != nil {
		return CompareView{}, About("ดวงที่สอง", err)
	}
	// The report checks the rules and finds the aspects, so the screen and the file
	// cannot differ.
	pair, err := export.NewCompatibility(first.Chart, second.Chart, export.Options{})
	if err != nil {
		return CompareView{}, err
	}
	return CompareView{A: first, B: second, Rules: pair.Rules, Aspects: pair.Aspects}, nil
}
