package chart

import (
	"math"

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
	UjWilat     = "อุจจาวิลาส" // the sign before อุจจ์
	UjPhimuk    = "อุจจาภิมุข" // the sign after อุจจ์
	Moola       = "มูลตรีโกณ"
	MahaJak     = "มหาจักร"
	JulaJak     = "จุลจักร"
	RachaChok   = "ราชาโชค"
	TheviChok   = "เทวีโชค"
	Vargottama  = "วรโคตม"
	deepOrb     = 1.0 // degrees either side of the exact point
	degreeUnset = -1.0
)

// standard holds only the four independent signs of a planet. ประ, นิจ, จุลจักร
// and เทวีโชค are by definition the opposite signs, อุจจาวิลาส and อุจจาภิมุข the
// signs beside อุจจ์, and เกษตร comes from signLords, so the table cannot
// contradict itself. The result equals the table on th.wikipedia.org
// "โหราศาสตร์ไทย" for all eight bodies.
//
// Signs of อุจจ์: Thai Wikipedia "มาตรฐานดาว" and maneedee.com. มหาจักร:
// sana-anong.com and baankhunyai on bloggang.com, plus hippohoro.blogspot.com.
// ราชาโชค: 7horasad.com and baankhunyai. See docs/calculation-chart.md.
//
// ujDeg is the exact exaltation degree (BPHS ch. 3). Rahu has no agreed degree.
type standard struct {
	uj        int
	ujDeg     float64
	mahaJak   int
	rachaChok int
}

var standards = map[model.Body]standard{
	model.Sun:     {uj: 1, ujDeg: 10, mahaJak: 4, rachaChok: 3},
	model.Moon:    {uj: 2, ujDeg: 3, mahaJak: 1, rachaChok: 6},
	model.Mars:    {uj: 10, ujDeg: 28, mahaJak: 6, rachaChok: 2},
	model.Mercury: {uj: 6, ujDeg: 15, mahaJak: 5, rachaChok: 5},
	model.Jupiter: {uj: 4, ujDeg: 5, mahaJak: 8, rachaChok: 1},
	model.Venus:   {uj: 12, ujDeg: 27, mahaJak: 9, rachaChok: 4},
	model.Saturn:  {uj: 7, ujDeg: 20, mahaJak: 2, rachaChok: 8},
	model.Rahu:    {uj: 8, ujDeg: degreeUnset, mahaJak: 10, rachaChok: 7},
}

// moolas are the moolatrikona ranges, from <= degree < to (BPHS ch. 3). It is an
// Indian standard, not a Thai one. Saturn's range lies in Aquarius, which the
// Thai rule gives to Rahu, so Saturn has none here.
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
}

func opposite(sign int) int { return mod12(sign+5) + 1 }

func isExalted(b model.Body, sign int) bool {
	s, ok := standards[b]
	return ok && s.uj == sign
}

func isDebilitated(b model.Body, sign int) bool {
	s, ok := standards[b]
	return ok && opposite(s.uj) == sign
}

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
	add(sign == s.uj && deep, MahaUj)
	add(sign == s.uj && !deep, Uj)
	add(sign == opposite(s.uj) && deep, MahaNij)
	add(sign == opposite(s.uj) && !deep, Nij)
	add(sign == mod12(s.uj-2)+1, UjWilat)
	add(sign == mod12(s.uj)+1, UjPhimuk)
	add(signLords[sign-1] == b, Kaset)
	if m, ok := moolas[b]; ok && byDegree {
		add(sign == m.sign && deg >= m.from && deg < m.to, Moola)
	}
	add(signLords[opposite(sign)-1] == b, Pra)
	add(sign == s.mahaJak, MahaJak)
	add(sign == opposite(s.mahaJak), JulaJak)
	add(sign == s.rachaChok, RachaChok)
	add(sign == opposite(s.rachaChok), TheviChok)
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
	o, ok := combustOrbs[p.Body]
	if !ok {
		return false
	}
	orb := o.direct
	if p.Retrograde {
		orb = o.retro
	}
	return separation(p.Longitude, sunLon) <= orb+boundaryEps
}
