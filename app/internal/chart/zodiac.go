package chart

import (
	"math"
	"slices"

	"aetoxastro/internal/model"
)

// Every boundary this package needs (sign 30°, drekkana 10°, nakshatra 13°20',
// navamsa and pada 3°20') is a multiple of 3°20'. A longitude is therefore
// split once into one of 108 navamsas and the remainder, and everything else is
// integer arithmetic. The parts can never disagree at a boundary.
const (
	navamsa = 10.0 / 3
	// boundaryEps (degrees) pulls a position that missed a boundary only
	// through floating point onto it. It is about 0.000004 arc seconds.
	boundaryEps = 1e-9
)

type point struct {
	lon float64 // 0 <= lon < 360
	nav int     // 0-107, navamsas from 0° Aries
	off float64 // degrees into the navamsa, 0 <= off < 3°20'
}

// locate expects 0 <= lon < 360.
func locate(lon float64) point {
	if n := int(math.Round(lon / navamsa)); math.Abs(lon-float64(n)*10/3) < boundaryEps {
		n %= 108
		return point{lon: float64(n) * 10 / 3, nav: n}
	}
	n := int(math.Floor(lon / navamsa))
	return point{lon: lon, nav: n, off: lon - float64(n)*10/3}
}

func (p point) nakshatra() int { return p.nav/4 + 1 }
func (p point) pada() int      { return p.nav%4 + 1 }

type division struct {
	name string
	// place returns the 0-based sign and the degree inside it. In D3 and D9 the
	// part of the sign is stretched to a full 30°, as the old app did.
	place func(point) (sign int, deg float64)
}

var (
	d1 = division{"D1", func(p point) (int, float64) {
		s := p.nav / 9
		return s, math.Max(0, p.lon-float64(s)*30)
	}}
	// D3: the three decanates of a sign go to the 1st, 5th and 9th sign from it
	// (BPHS ch. 6; the Thai ตรียางค์ 1-5-9 rule).
	d3 = division{"D3", func(p point) (int, float64) {
		s, part := p.nav/9, p.nav%9/3
		return (s + 4*part) % 12, (float64(p.nav%3)*10/3 + p.off) * 3
	}}
	// D9: movable signs start from themselves, fixed from the 9th, dual from the
	// 5th (BPHS ch. 6). That is the same as counting navamsas from 0° Aries.
	d9 = division{"D9", func(p point) (int, float64) {
		return p.nav % 12, p.off * 9
	}}
)

// houseOf counts Whole Sign houses. Both signs are 1-based.
func houseOf(sign, lagnaSign int) int { return mod12(sign-lagnaSign) + 1 }

func mod12(n int) int { return (n%12 + 12) % 12 }

// separation is the shorter arc between two longitudes, 0-180.
func separation(a, b float64) float64 {
	d := math.Abs(a - b)
	if d > 180 {
		d = 360 - d
	}
	return d
}

// signLords is the lord of each sign for the rules that need exactly one, such as
// ตนุเศษ and the yogas: Rahu for Aquarius. Ketu and Uranus rule nothing.
var signLords = [12]model.Body{
	model.Mars, model.Venus, model.Mercury, model.Moon, model.Sun, model.Mercury,
	model.Venus, model.Mars, model.Jupiter, model.Saturn, model.Rahu, model.Jupiter,
}

// SignLord returns the Thai ruler of sign 1-12, or "" when out of range.
func SignLord(sign int) model.Body {
	if sign < 1 || sign > 12 {
		return ""
	}
	return signLords[sign-1]
}

// SignLords returns every ruler of sign 1-12: Saturn and Rahu for Aquarius, one
// planet for the others, none when out of range.
func SignLords(sign int) []model.Body {
	switch b := SignLord(sign); b {
	case "":
		return nil
	case model.Rahu:
		return []model.Body{model.Saturn, model.Rahu}
	default:
		return []model.Body{b}
	}
}

func rules(b model.Body, sign int) bool { return slices.Contains(SignLords(sign), b) }

// lordships lists the houses a body rules, in ascending order.
func lordships(b model.Body, lagnaSign int) []int {
	houses := []int{}
	for h := 1; h <= 12; h++ {
		if rules(b, mod12(lagnaSign+h-2)+1) {
			houses = append(houses, h)
		}
	}
	return houses
}
