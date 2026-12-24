package taksa

import (
	"errors"
	"math"
	"testing"

	"aetoxastro/internal/model"
)

// The examples are the ones worked out on the source pages.
func TestYearlyPublishedExamples(t *testing.T) {
	tests := []struct {
		source string
		birth  model.Body
		age    int
		body   model.Body
		place  string
		centre bool
	}{
		{"joop-astro", model.Jupiter, 1, model.Jupiter, "บริวาร", false},
		{"joop-astro", model.Jupiter, 2, model.Rahu, "อายุ", false},
		{"joop-astro", model.Jupiter, 3, model.Venus, "เดช", false},
		{"joop-astro", model.Jupiter, 4, model.Sun, "ศรี", false},
		{"joop-astro", model.Jupiter, 5, model.Jupiter, "บริวาร", true},
		{"joop-astro", model.Jupiter, 6, model.Moon, "มูละ", false},
		{"joop-astro", model.Jupiter, 7, model.Mars, "อุตสาหะ", false},
		{"joop-astro", model.Sun, 49, model.Mars, "เดช", false},
		{"horocrystal", model.Moon, 47, model.Mars, "อายุ", false},
		{"sana-anong5", model.Jupiter, 33, model.Moon, "มูละ", false},
		{"zodietcwise", model.Venus, 48, model.Jupiter, "มนตรี", true},
		{"zodietcwise", model.Mars, 2, model.Mercury, "อายุ", false},
	}
	for _, tt := range tests {
		ages, err := Ages(tt.birth, DefaultCycle)
		if err != nil {
			t.Fatal(err)
		}
		got := ages[tt.age-1]
		if got.Age != tt.age || got.Body != tt.body || got.Place != tt.place {
			t.Errorf("%s: %s age %d = %+v, want %s %s", tt.source, tt.birth, tt.age, got, tt.body, tt.place)
		}
		if c, err := IsCentreYear(tt.birth, tt.age); err != nil || c != tt.centre {
			t.Errorf("%s: %s age %d centre = %v, %v", tt.source, tt.birth, tt.age, c, err)
		}
	}
}

func TestYearlyWraps(t *testing.T) {
	for _, s := range ring {
		for _, cycle := range []Cycle{CycleEight, CycleNine} {
			ages, err := Ages(s.body, cycle)
			if err != nil {
				t.Fatal(err)
			}
			if len(ages) != MaxAge {
				t.Fatalf("got %d ages", len(ages))
			}
			natal, _ := Places(s.body)
			seen := map[model.Body]int{}
			for i, a := range ages {
				if a.Age != i+1 {
					t.Fatalf("age %d at index %d", a.Age, i)
				}
				if i < int(cycle) {
					seen[a.Body]++
				} else if first := ages[i%int(cycle)]; a.Body != first.Body || a.Place != first.Place {
					t.Errorf("%s cycle %d: age %d differs from age %d", s.body, cycle, a.Age, first.Age)
				}
				for _, p := range natal { // Place is always the natal place of Body
					if p.Body == a.Body && p.Name != a.Place {
						t.Errorf("%s age %d: %s is %s, natal %s", s.body, a.Age, a.Body, a.Place, p.Name)
					}
				}
			}
			for _, o := range ring {
				want := 1
				if cycle == CycleNine && o.body == model.Jupiter {
					want = 2 // its own year and the centre year
				}
				if seen[o.body] != want {
					t.Errorf("%s cycle %d: %s comes %d times, want %d", s.body, cycle, o.body, seen[o.body], want)
				}
			}
		}
	}

	// Under the eight-year rule the ninth running age is back at the start.
	eight, _ := Ages(model.Moon, CycleEight)
	if eight[7].Body != model.Sun || eight[8].Body != model.Moon || eight[8].Place != "บริวาร" {
		t.Errorf("ages 8 and 9 = %+v %+v", eight[7], eight[8])
	}
	// Under the default rule age 9 is the centre year of a Monday birth.
	nine, _ := Ages(model.Moon, CycleNine)
	if nine[7].Body != model.Sun || nine[8].Body != model.Jupiter || nine[9].Body != model.Moon {
		t.Errorf("ages 8, 9, 10 = %+v %+v %+v", nine[7], nine[8], nine[9])
	}
}

func TestYearTableMatchesPublished(t *testing.T) {
	// joop-astro: Sunday birth, running age 49. กาลกิณีจร is the Moon.
	want := []model.Body{model.Mars, model.Mercury, model.Saturn, model.Jupiter, model.Rahu, model.Venus, model.Sun, model.Moon}
	ages, _ := Ages(model.Sun, DefaultCycle)
	year, err := Places(ages[48].Body)
	if err != nil {
		t.Fatal(err)
	}
	for i, p := range year {
		if p.Body != want[i] {
			t.Errorf("%sจร = %s, want %s", p.Name, p.Body, want[i])
		}
	}
}

func TestYearlyErrors(t *testing.T) {
	if _, err := Ages(model.Uranus, DefaultCycle); !errors.Is(err, ErrNotTaksaPlanet) {
		t.Errorf("Uranus: %v", err)
	}
	if _, err := Ages(model.Sun, 7); err == nil {
		t.Error("cycle 7 accepted")
	}
	if _, err := IsCentreYear(model.Sun, 0); err == nil {
		t.Error("age 0 accepted")
	}
	if _, err := LifePeriods(model.Lagna); !errors.Is(err, ErrNotTaksaPlanet) {
		t.Errorf("Lagna: %v", err)
	}
}

func TestLifePeriods(t *testing.T) {
	// Age edges as printed on punnapron2013.blogspot.com, from birth to 108.
	edges := map[model.Body][]float64{
		model.Sun:     {0, 6, 21, 29, 46, 56, 75, 87, 108},
		model.Moon:    {0, 15, 23, 40, 50, 69, 81, 102, 108},
		model.Mars:    {0, 8, 25, 35, 54, 66, 87, 93, 108},
		model.Mercury: {0, 17, 27, 46, 58, 79, 85, 100, 108},
	}
	for birth, want := range edges {
		got, err := LifePeriods(birth)
		if err != nil {
			t.Fatal(err)
		}
		for i, p := range got {
			if p.StartAge != want[i] || p.EndAge != want[i+1] {
				t.Errorf("%s period %d (%s) = %v-%v, want %v-%v", birth, i+1, p.Body, p.StartAge, p.EndAge, want[i], want[i+1])
			}
		}
	}

	for _, s := range ring {
		periods, err := LifePeriods(s.body)
		if err != nil {
			t.Fatal(err)
		}
		if periods[0].Body != s.body || periods[7].EndAge != LifeCycleYears {
			t.Errorf("%s starts with %s and ends at %v", s.body, periods[0].Body, periods[7].EndAge)
		}
		for _, p := range periods {
			if len(p.Sub) != 8 || p.Sub[0].Body != p.Body || p.Sub[0].StartAge != p.StartAge || p.Sub[7].EndAge != p.EndAge {
				t.Errorf("%s: inner periods do not fill %s", s.body, p.Body)
			}
			for i := 1; i < len(p.Sub); i++ {
				if p.Sub[i].StartAge != p.Sub[i-1].EndAge {
					t.Errorf("%s: gap inside %s", s.body, p.Body)
				}
			}
		}
	}

	// hora.in.th: the Moon inside Mercury lasts 17 * 15 / 108 years.
	mercury, _ := LifePeriods(model.Mercury)
	for _, sub := range mercury[0].Sub {
		if sub.Body == model.Moon && math.Abs(sub.EndAge-sub.StartAge-17.0*15/108) > 1e-9 {
			t.Errorf("Moon inside Mercury = %v years", sub.EndAge-sub.StartAge)
		}
	}
}
