package chart

import (
	"math"

	"aetoxastro/internal/model"
)

// aspectKinds holds the angles and the default orbs of the old app
// (backend/core/constants.py, WESTERN_ASPECTS, up to tag v2.0.0).
var aspectKinds = []struct {
	angle int
	orb   float64
}{{0, 8}, {60, 6}, {90, 7}, {120, 8}, {180, 8}}

// aspectBetween returns the closest aspect within orb. A pair never has two
// aspects, however wide the orb. orb <= 0 means the default orb of each angle.
func aspectBetween(a, b model.Placement, orb float64) (model.Aspect, bool) {
	sep := separation(a.Longitude, b.Longitude)
	best := model.Aspect{A: a.Body, B: b.Body}
	found := false
	for _, k := range aspectKinds {
		limit := k.orb
		if orb > 0 {
			limit = orb
		}
		off := math.Abs(sep - float64(k.angle))
		if off <= limit+boundaryEps && (!found || off < best.Orb) {
			best.Angle, best.Orb, found = k.angle, off, true
		}
	}
	return best, found
}

// aspectsWithin finds the aspects between the planets of one wheel. The lagna is
// left out, as in the old app.
func aspectsWithin(p []model.Placement) []model.Aspect {
	out := []model.Aspect{}
	for i := range p {
		for j := i + 1; j < len(p); j++ {
			if p[i].Body == model.Lagna || p[j].Body == model.Lagna {
				continue
			}
			if a, ok := aspectBetween(p[i], p[j], 0); ok {
				out = append(out, a)
			}
		}
	}
	return out
}

// CrossAspects finds the aspects from every placement in a to every placement in
// b, for compatibility and for transit to natal. A comes from a and B from b.
// Everything passed in is used, so leave out the transit lagna if it is not
// wanted. orb is in degrees; 0 or less means the default orb of each angle.
func CrossAspects(a, b []model.Placement, orb float64) []model.Aspect {
	out := []model.Aspect{}
	for _, x := range a {
		for _, y := range b {
			if asp, ok := aspectBetween(x, y, orb); ok {
				out = append(out, asp)
			}
		}
	}
	return out
}
