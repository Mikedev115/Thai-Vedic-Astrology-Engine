package taksa

import (
	"slices"
	"time"

	"aetoxastro/internal/model"
)

// ChangeKind says which count of the Taksa moved on.
type ChangeKind string

const (
	YearChange  ChangeKind = "year"  // ทักษาจร, on each birthday
	LifeChange  ChangeKind = "life"  // ดาวเสวยอายุ
	InnerChange ChangeKind = "inner" // ดาวแทรก
)

// Change is the start of a year or of a period of life.
type Change struct {
	Kind   ChangeKind `json:"kind"`
	Time   time.Time  `json:"time"`   // UTC, to the minute
	Age    int        `json:"age"`    // running age (อายุย่าง) from then on
	Body   model.Body `json:"body"`   // the planet that takes over
	Place  string     `json:"place"`  // its natal place
	Centre bool       `json:"centre"` // see model.TaksaAge
}

// Changes lists what starts from one moment to another in time order, after what
// already runs at the first of them. birth is in the timezone of the birth.
//
// Whole ages fall on birthdays. An inner period starts inside a year, and its
// part of the year is taken from the days between the two birthdays. Sources
// differ on the length of a year, so its date is approximate.
func Changes(t model.Taksa, birth, from, to time.Time) ([]Change, error) {
	periods, err := LifePeriods(t.BirthBody)
	if err != nil {
		return nil, err
	}
	place := map[model.Body]string{}
	for _, p := range t.Places {
		place[p.Body] = p.Name
	}

	out := []Change{}
	running := map[ChangeKind]Change{}
	add := func(c Change) {
		switch {
		case c.Time.After(to):
		case c.Time.Before(from):
			running[c.Kind] = c
		default:
			out = append(out, c)
		}
	}
	for _, a := range t.Ages {
		add(Change{YearChange, ageTime(birth, float64(a.Age-1)), a.Age, a.Body, a.Place, a.Centre})
	}
	period := func(kind ChangeKind, p Period, cycle int) {
		age := p.StartAge + float64(cycle*LifeCycleYears)
		add(Change{Kind: kind, Time: ageTime(birth, age), Age: int(age+1e-9) + 1, Body: p.Body, Place: place[p.Body]})
	}
	for cycle := 0; cycle*LifeCycleYears < MaxAge; cycle++ {
		for _, p := range periods {
			period(LifeChange, p, cycle)
			for _, s := range p.Sub {
				period(InnerChange, s, cycle)
			}
		}
	}
	for _, c := range running {
		out = append(out, c)
	}
	rank := []ChangeKind{YearChange, LifeChange, InnerChange}
	slices.SortFunc(out, func(a, b Change) int {
		if n := a.Time.Compare(b.Time); n != 0 {
			return n
		}
		return slices.Index(rank, a.Kind) - slices.Index(rank, b.Kind)
	})
	return out, nil
}

// ageTime is the moment of an age in years.
func ageTime(birth time.Time, age float64) time.Time {
	whole := int(age + 1e-9)
	day := birth.AddDate(whole, 0, 0)
	part := max(0, age-float64(whole))
	return day.Add(time.Duration(part * float64(birth.AddDate(whole+1, 0, 0).Sub(day)))).UTC().Truncate(time.Minute)
}
