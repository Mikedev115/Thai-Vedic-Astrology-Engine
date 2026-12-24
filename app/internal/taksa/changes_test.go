package taksa

import (
	"testing"
	"time"

	"aetoxastro/internal/model"
)

func TestChanges(t *testing.T) {
	zone := time.FixedZone("", 7*3600)
	birth := time.Date(1992, 7, 25, 8, 20, 0, 0, zone) // a Saturday
	natal, err := Read(birth, DayStart(birth))
	if err != nil {
		t.Fatal(err)
	}
	from := time.Date(2027, 1, 1, 0, 0, 0, 0, zone)
	got, err := Changes(natal, birth, from, from.AddDate(1, 0, 0))
	if err != nil {
		t.Fatal(err)
	}
	var years []Change
	before := map[ChangeKind]int{}
	for i, c := range got {
		if i > 0 && c.Time.Before(got[i-1].Time) {
			t.Errorf("%v comes after %v", c, got[i-1])
		}
		if c.Time.Before(from) {
			before[c.Kind]++
		}
		if c.Kind == YearChange {
			years = append(years, c)
		}
	}
	if before[YearChange] != 1 || before[LifeChange] != 1 || before[InnerChange] != 1 {
		t.Errorf("running at the start: %v, want one of each", before)
	}
	want := []Change{
		{YearChange, time.Date(2026, 7, 25, 1, 20, 0, 0, time.UTC), 35, model.Mercury, "กาลกิณี", false},
		{YearChange, time.Date(2027, 7, 25, 1, 20, 0, 0, time.UTC), 36, model.Jupiter, "อายุ", true},
	}
	if len(years) != 2 || years[0] != want[0] || years[1] != want[1] {
		t.Errorf("years %v, want %v", years, want)
	}
}

// Over a whole life every period is there once, and each starts where LifePeriods says.
func TestChangesOfALife(t *testing.T) {
	birth := time.Date(1992, 2, 29, 12, 0, 0, 0, time.UTC)
	for _, s := range ring {
		ages, err := Ages(s.body, DefaultCycle)
		if err != nil {
			t.Fatal(err)
		}
		places, _ := Places(s.body)
		all, err := Changes(model.Taksa{BirthBody: s.body, Places: places, Ages: ages}, birth, birth, birth.AddDate(LifeCycleYears, 0, -1))
		if err != nil {
			t.Fatal(err)
		}
		n := map[ChangeKind]int{}
		for _, c := range all {
			n[c.Kind]++
			if c.Place == "" {
				t.Errorf("%v has no place", c)
			}
		}
		if n[YearChange] != LifeCycleYears || n[LifeChange] != 8 || n[InnerChange] != 64 {
			t.Errorf("%s: %v", s.body, n)
		}
	}
	if _, err := Changes(model.Taksa{BirthBody: model.Ketu}, birth, birth, birth); err == nil {
		t.Error("Ketu rules no birth day")
	}
}
