package taksa

import (
	"fmt"

	"aetoxastro/internal/model"
)

// MaxAge is the last running age listed by Ages.
const MaxAge = 120

// Cycle is the number of years after which the yearly count (ทักษาจร) repeats.
type Cycle int

const (
	// CycleNine walks the eight planets from the birth planet and then spends a
	// ninth year in the centre of the table, where Jupiter stands in as
	// บริวารจร. This is the owner's rule. The published ones count nine too, but
	// enter the centre between the Sun and the Moon; see docs/calculation-taksa.md.
	CycleNine Cycle = 9
	// CycleEight walks the eight planets only (running age divided by 8).
	// Source: vzmart.com/274.
	CycleEight Cycle = 8
	// DefaultCycle is the rule of the program.
	DefaultCycle = CycleNine
)

// centre is the marker for the middle cell in a yearly path.
const centre = -1

// Ages lists the running ages (อายุย่าง) 1 to MaxAge. The count starts on the
// birth planet at age 1 and moves one cell clockwise a year. Body is the planet
// the year falls on, which acts as บริวารจร, and Place is its natal place.
func Ages(birth model.Body, cycle Cycle) ([]model.TaksaAge, error) {
	path, err := yearPath(birth, cycle)
	if err != nil {
		return nil, err
	}
	start := ringIndex(birth)
	out := make([]model.TaksaAge, MaxAge)
	for i := range out {
		cell := path[i%len(path)]
		isCentre := cell == centre
		if isCentre {
			cell = ringIndex(model.Jupiter)
		}
		out[i] = model.TaksaAge{
			Age:    i + 1,
			Body:   ring[cell].body,
			Place:  places[(cell-start+len(ring))%len(ring)].name,
			Centre: isCentre,
		}
	}
	return out, nil
}

// IsCentreYear reports whether a running age falls on the centre of the table
// under CycleNine, so that Jupiter only stands in for it.
func IsCentreYear(birth model.Body, age int) (bool, error) {
	path, err := yearPath(birth, CycleNine)
	if err != nil {
		return false, err
	}
	if age < 1 {
		return false, fmt.Errorf("taksa: running age starts at 1, got %d", age)
	}
	return path[(age-1)%len(path)] == centre, nil
}

// yearPath returns the ring indexes visited in one cycle from the birth planet.
func yearPath(birth model.Body, cycle Cycle) ([]int, error) {
	start := ringIndex(birth)
	if start < 0 {
		return nil, fmt.Errorf("%w: %q", ErrNotTaksaPlanet, birth)
	}
	if cycle != CycleNine && cycle != CycleEight {
		return nil, fmt.Errorf("taksa: unknown yearly cycle %d", cycle)
	}
	path := make([]int, 0, cycle)
	for i := range ring {
		path = append(path, (start+i)%len(ring))
	}
	if cycle == CycleNine {
		path = append(path, centre)
	}
	return path, nil
}

// LifeCycleYears is the sum of the eight planet strengths.
const LifeCycleYears = 108

// Period is a stretch of life ruled by one planet (ทักษาเสวยอายุ). Ages are in
// completed years since birth, with fractions for the inner periods.
type Period struct {
	Body     model.Body `json:"body"`
	StartAge float64    `json:"startAge"`
	EndAge   float64    `json:"endAge"`
	Sub      []Period   `json:"sub"` // inner planets (ดาวแทรก), empty at the lowest level
}

// LifePeriods returns the eight weighted life periods of one 108-year cycle.
// They follow the table clockwise from the birth planet, which starts with its
// full length at birth. Inside each period all eight planets take a share of
// years(period) * years(inner) / 108, starting with the ruler itself.
// After 108 the same cycle starts again.
// Sources: hora.in.th/thewada, horasatthai.com, mutelism.com, punnapron2013.
func LifePeriods(birth model.Body) ([]Period, error) {
	start := ringIndex(birth)
	if start < 0 {
		return nil, fmt.Errorf("%w: %q", ErrNotTaksaPlanet, birth)
	}
	out := make([]Period, len(ring))
	from := 0 // whole years, so the outer edges stay exact
	for i := range ring {
		cell := (start + i) % len(ring)
		years := ring[cell].years
		sub := make([]Period, len(ring))
		done := 0 // strengths used so far, out of 108
		for j := range ring {
			inner := ring[(cell+j)%len(ring)]
			sub[j] = Period{
				Body:     inner.body,
				StartAge: float64(from) + float64(years*done)/LifeCycleYears,
				EndAge:   float64(from) + float64(years*(done+inner.years))/LifeCycleYears,
				Sub:      []Period{},
			}
			done += inner.years
		}
		out[i] = Period{
			Body:     ring[cell].body,
			StartAge: float64(from),
			EndAge:   float64(from + years),
			Sub:      sub,
		}
		from += years
	}
	return out, nil
}
