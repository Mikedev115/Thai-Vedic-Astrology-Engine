package chart

import (
	"math"
	"slices"

	"aetoxastro/internal/model"
)

// Thai names of the planetary standards (มาตรฐานดาว), as they appear in
// Placement.Dignities.
const (
	Kaset       = "เกษตร"
	Pra         = "ประ"
	Uj          = "อุจจ์"
	MahaUj      = "มหาอุจจ์"
	Nij         = "นิจ"
	MahaNij     = "มหานิจ"
	Moola       = "มูลตรีโกณ"
	MahaJak     = "มหาจักร"
	JulaJak     = "จุลจักร"
	RachaChok   = "ราชาโชค"
	TheviChok   = "เทวีโชค"
	Vargottama  = "วรโคตม"
	deepOrb     = 1.0 // degrees either side of the exact point
	degreeUnset = -1.0
)

// standard lists the signs of a body for each planetary standard. It is the
// owner's table: the one of the first version of the program, corrected in two
// cells by the owner's own reference chart (see docs/calculation-chart.md). Other
// tables put some standards in opposite signs; this one does not, so every sign
// is written out.
//
// ujDeg is the exact exaltation degree (BPHS ch. 3), where one is known.
type standard struct {
	kaset, pra         []int
	uj, nij            []int
	ujDeg              float64
	mahaJak, julaJak   []int
	rachaChok, theviCh []int
}

var standards = map[model.Body]standard{
	model.Sun: {kaset: []int{5}, pra: []int{11}, uj: []int{1}, nij: []int{7}, ujDeg: 10,
		mahaJak: []int{4}, julaJak: []int{9}, rachaChok: []int{3}, theviCh: []int{8}},
	model.Moon: {kaset: []int{4}, pra: []int{10}, uj: []int{2}, nij: []int{8}, ujDeg: 3,
		mahaJak: []int{5}, julaJak: []int{10}, theviCh: []int{9}},
	model.Mars: {kaset: []int{1, 8}, pra: []int{2, 7}, uj: []int{10}, nij: []int{4}, ujDeg: 28,
		mahaJak: []int{3}, julaJak: []int{12}, rachaChok: []int{2}, theviCh: []int{10}},
	model.Mercury: {kaset: []int{3, 6}, pra: []int{9, 12}, uj: []int{6}, nij: []int{12}, ujDeg: 15,
		mahaJak: []int{2}, julaJak: []int{1}, rachaChok: []int{5}, theviCh: []int{7}},
	model.Jupiter: {kaset: []int{9, 12}, pra: []int{3, 6}, uj: []int{4}, nij: []int{10}, ujDeg: 5,
		mahaJak: []int{8}, julaJak: []int{3}, rachaChok: []int{1}, theviCh: []int{11}},
	model.Venus: {kaset: []int{2, 7}, pra: []int{1, 8}, uj: []int{12}, nij: []int{6}, ujDeg: 27,
		mahaJak: []int{11}, julaJak: []int{4}, rachaChok: []int{9}, theviCh: []int{6}},
	model.Saturn: {kaset: []int{10, 11}, pra: []int{4, 5}, uj: []int{7}, nij: []int{1}, ujDeg: 20,
		mahaJak: []int{9}, julaJak: []int{5}, rachaChok: []int{8}, theviCh: []int{1}},
	model.Rahu: {kaset: []int{11}, pra: []int{5}, uj: []int{8}, ujDeg: degreeUnset,
		mahaJak: []int{2, 4}, julaJak: []int{9}, rachaChok: []int{12}, theviCh: []int{8}},
	model.Ketu: {kaset: []int{8}, pra: []int{2}, uj: []int{8}, nij: []int{2}, ujDeg: degreeUnset,
		mahaJak: []int{10}, julaJak: []int{4}, rachaChok: []int{6}, theviCh: []int{12}},

	// The planets found by telescope. The screen marks theirs with "(Modern)".
	model.Uranus: {kaset: []int{11}, pra: []int{5}, uj: []int{8}, nij: []int{2}, ujDeg: degreeUnset,
		mahaJak: []int{9}, rachaChok: []int{1}},
	model.Neptune: {kaset: []int{12}, uj: []int{10}, nij: []int{4}, ujDeg: degreeUnset,
		mahaJak: []int{2}, rachaChok: []int{7}},
	model.Pluto: {kaset: []int{8}, pra: []int{2}, uj: []int{5}, nij: []int{11}, ujDeg: degreeUnset,
		mahaJak: []int{4}, rachaChok: []int{11}},
}

// IsModern tells the planets that no old text knows.
func IsModern(b model.Body) bool {
	return b == model.Uranus || b == model.Neptune || b == model.Pluto
}

// moolas are the moolatrikona ranges, from <= degree < to (BPHS ch. 3). It is an
// Indian standard, not a Thai one.
var moolas = map[model.Body]struct {
	sign     int
	from, to float64
}{
	model.Sun:     {5, 0, 20},
	model.Moon:    {2, 4, 30},
	model.Mars:    {1, 0, 12},
	model.Mercury: {6, 16, 20},
	model.Jupiter: {9, 0, 10},
	model.Venus:   {7, 0, 15},
	model.Saturn:  {11, 0, 20},
}

func opposite(sign int) int { return mod12(sign+5) + 1 }

func isExalted(b model.Body, sign int) bool { return slices.Contains(standards[b].uj, sign) }

func isDebilitated(b model.Body, sign int) bool { return slices.Contains(standards[b].nij, sign) }

// dignities lists the standards a body holds in a sign. มหาอุจจ์ replaces อุจจ์
// and มหานิจ replaces นิจ. Standards that depend on the degree need a real one,
// so they are only given in D1 (byDegree): the stretched degrees of D3 and D9
// are not positions in the sky.
func dignities(b model.Body, sign int, deg float64, byDegree bool) []string {
	out := []string{}
	s, ok := standards[b]
	if !ok {
		return out
	}
	deep := byDegree && s.ujDeg != degreeUnset && math.Abs(deg-s.ujDeg) <= deepOrb+boundaryEps
	add := func(cond bool, name string) {
		if cond {
			out = append(out, name)
		}
	}
	in := func(signs []int) bool { return slices.Contains(signs, sign) }
	add(in(s.uj) && deep, MahaUj)
	add(in(s.uj) && !deep, Uj)
	add(in(s.nij) && deep, MahaNij)
	add(in(s.nij) && !deep, Nij)
	add(in(s.kaset), Kaset)
	if m, ok := moolas[b]; ok && byDegree {
		add(sign == m.sign && deg >= m.from && deg < m.to, Moola)
	}
	add(in(s.pra), Pra)
	add(in(s.mahaJak), MahaJak)
	add(in(s.julaJak), JulaJak)
	add(in(s.rachaChok), RachaChok)
	add(in(s.theviCh), TheviChok)
	return out
}

// combustOrbs are the distances from the Sun, direct and retrograde (the common
// table; Mars, Jupiter and Saturn from Surya Siddhanta ch. 9). The Sun, the
// nodes and Uranus are never combust.
var combustOrbs = map[model.Body]struct{ direct, retro float64 }{
	model.Moon:    {12, 12},
	model.Mars:    {17, 17},
	model.Mercury: {14, 12},
	model.Jupiter: {11, 11},
	model.Venus:   {10, 8},
	model.Saturn:  {15, 15},
}

func isCombust(p model.Position, sunLon float64) bool {
	orb := combustOrb(p.Body, p.Retrograde)
	return orb > 0 && separation(p.Longitude, sunLon) <= orb+boundaryEps
}

// combustOrb is 0 for a body that is never combust.
func combustOrb(b model.Body, retrograde bool) float64 {
	if retrograde {
		return combustOrbs[b].retro
	}
	return combustOrbs[b].direct
}
