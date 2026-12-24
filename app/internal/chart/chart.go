// Package chart turns raw sidereal positions into a full reading: the D1, D3 and
// D9 wheels with houses, dignities, aspects and yogas, the Vimshottari dasha and
// the Thai rules of compatibility. It calculates no positions itself.
//
// Every rule and its source is described in docs/calculation-chart.md.
package chart

import (
	"errors"
	"fmt"
	"math"
	"slices"
	"time"

	"aetoxastro/internal/model"
)

// Build reads one chart. moment is the instant of birth, lagna the sidereal
// ascendant and pos the position of every body in model.Planets, in any order.
// Taksa is left nil.
func Build(b model.BirthData, moment time.Time, lagna float64, pos []model.Position) (model.Chart, error) {
	if moment.IsZero() {
		return model.Chart{}, errors.New("chart: the moment is not set")
	}
	bodies, err := orderBodies(lagna, pos)
	if err != nil {
		return model.Chart{}, err
	}
	points := make(map[model.Body]point, len(bodies))
	for i, p := range bodies {
		points[p.Body] = locate(p.Longitude)
		bodies[i].Longitude = points[p.Body].lon
	}
	moment = moment.UTC()
	return model.Chart{
		Birth:  b,
		Moment: moment,
		D1:     buildDivision(d1, bodies, points),
		D3:     buildDivision(d3, bodies, points),
		D9:     buildDivision(d9, bodies, points),
		Dashas: vimshottari(points[model.Moon], moment),
	}, nil
}

// orderBodies checks the input and returns the lagna followed by the bodies in
// model.Planets order.
func orderBodies(lagna float64, pos []model.Position) ([]model.Position, error) {
	if err := checkLongitude(model.Lagna, lagna); err != nil {
		return nil, err
	}
	byBody := make(map[model.Body]model.Position, len(pos))
	for _, p := range pos {
		if !slices.Contains(model.Planets, p.Body) {
			return nil, fmt.Errorf("chart: unexpected body %q", p.Body)
		}
		if _, dup := byBody[p.Body]; dup {
			return nil, fmt.Errorf("chart: %s is given twice", p.Body)
		}
		if err := checkLongitude(p.Body, p.Longitude); err != nil {
			return nil, err
		}
		if math.IsNaN(p.Speed) || math.IsInf(p.Speed, 0) {
			return nil, fmt.Errorf("chart: %s has no valid speed", p.Body)
		}
		byBody[p.Body] = p
	}
	out := []model.Position{{Body: model.Lagna, Longitude: lagna}}
	for _, b := range model.Planets {
		p, ok := byBody[b]
		if !ok {
			return nil, fmt.Errorf("chart: %s is missing", b)
		}
		out = append(out, p)
	}
	return out, nil
}

func checkLongitude(b model.Body, lon float64) error {
	if !(lon >= 0 && lon < 360) { // also catches NaN
		return fmt.Errorf("chart: longitude %v of %s is not in 0-360", lon, b)
	}
	return nil
}

// buildDivision reads one wheel from its own signs.
func buildDivision(div division, bodies []model.Position, points map[model.Body]point) model.Division {
	lagna0, _ := div.place(points[model.Lagna])
	lagnaSign := lagna0 + 1
	sunLon := points[model.Sun].lon

	placements := make([]model.Placement, 0, len(bodies))
	for _, pos := range bodies {
		p := placeIn(div, pos, points[pos.Body], lagnaSign)
		p.Combust = isCombust(pos, sunLon)
		if div.name == "D1" {
			p.Poison = Poison(pos.Longitude)
		}
		placements = append(placements, p)
	}
	return model.Division{
		Name:       div.name,
		LagnaSign:  lagnaSign,
		Placements: placements,
		Extras:     []model.Placement{},
		Aspects:    aspectsWithin(placements),
		Yogas:      findYogas(lagnaSign, placements),
	}
}

// placeIn puts one body into a wheel. Only what belongs to the sky and not to the
// wheel is carried over from the real position: speed, retrograde, nakshatra and
// pada.
func placeIn(div division, pos model.Position, pt point, lagnaSign int) model.Placement {
	s, deg := div.place(pt)
	sign, isD1 := s+1, div.name == "D1"
	if !isD1 {
		pos.Longitude = float64(s)*30 + deg
	}
	dig := dignities(pos.Body, sign, deg, isD1)
	// วรโคตม: the same sign in D1 and D9. It says nothing about D3.
	if div.name != "D3" && pt.nav/9 == pt.nav%12 {
		dig = append(dig, Vargottama)
	}
	return model.Placement{
		Position:     pos,
		Sign:         sign,
		DegreeInSign: deg,
		House:        houseOf(sign, lagnaSign),
		Nakshatra:    pt.nakshatra(),
		Pada:         pt.pada(),
		Dignities:    dig,
		Lordships:    lordships(pos.Body, lagnaSign),
	}
}

// WithExtras returns the chart with the points of model.Extras in its three
// wheels. They change nothing else in it. extras is in model.Extras order.
func WithExtras(c model.Chart, extras []model.Position) (model.Chart, error) {
	if len(extras) != len(model.Extras) {
		return model.Chart{}, fmt.Errorf("chart: %d extra points, want %d", len(extras), len(model.Extras))
	}
	for i, pos := range extras {
		if pos.Body != model.Extras[i] {
			return model.Chart{}, fmt.Errorf("chart: %q stands where %s belongs", pos.Body, model.Extras[i])
		}
		if err := checkLongitude(pos.Body, pos.Longitude); err != nil {
			return model.Chart{}, err
		}
	}
	for _, w := range []struct {
		div division
		to  *model.Division
	}{{d1, &c.D1}, {d3, &c.D3}, {d9, &c.D9}} {
		w.to.Extras = make([]model.Placement, len(extras))
		for i, pos := range extras {
			pt := locate(pos.Longitude)
			pos.Longitude = pt.lon
			w.to.Extras[i] = placeIn(w.div, pos, pt, w.to.LagnaSign)
		}
	}
	return c, nil
}

// HousesFrom returns a copy of p with houses and lordships counted from another
// lagna, such as transits read from the natal lagna. lagnaSign is 1-12. The
// input is not changed.
func HousesFrom(lagnaSign int, p []model.Placement) []model.Placement {
	out := make([]model.Placement, len(p))
	for i, x := range p {
		x.House = houseOf(x.Sign, lagnaSign)
		x.Lordships = lordships(x.Body, lagnaSign)
		x.Dignities = append([]string{}, x.Dignities...)
		out[i] = x
	}
	return out
}
