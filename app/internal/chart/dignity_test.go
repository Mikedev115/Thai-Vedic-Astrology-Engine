package chart

import (
	"slices"
	"testing"

	"aetoxastro/internal/model"
)

// The full table written out by sign, so a change to the derived rules shows.
func TestDignityTable(t *testing.T) {
	for b, want := range map[model.Body]map[string][]int{
		model.Sun:     {Kaset: {5}, Pra: {11}, Uj: {1}, Nij: {7}, UjWilat: {12}, UjPhimuk: {2}, MahaJak: {4}, JulaJak: {10}, RachaChok: {3}, TheviChok: {9}},
		model.Moon:    {Kaset: {4}, Pra: {10}, Uj: {2}, Nij: {8}, UjWilat: {1}, UjPhimuk: {3}, MahaJak: {1}, JulaJak: {7}, RachaChok: {6}, TheviChok: {12}},
		model.Mars:    {Kaset: {1, 8}, Pra: {2, 7}, Uj: {10}, Nij: {4}, UjWilat: {9}, UjPhimuk: {11}, MahaJak: {6}, JulaJak: {12}, RachaChok: {2}, TheviChok: {8}},
		model.Mercury: {Kaset: {3, 6}, Pra: {9, 12}, Uj: {6}, Nij: {12}, UjWilat: {5}, UjPhimuk: {7}, MahaJak: {5}, JulaJak: {11}, RachaChok: {5}, TheviChok: {11}},
		model.Jupiter: {Kaset: {9, 12}, Pra: {3, 6}, Uj: {4}, Nij: {10}, UjWilat: {3}, UjPhimuk: {5}, MahaJak: {8}, JulaJak: {2}, RachaChok: {1}, TheviChok: {7}},
		model.Venus:   {Kaset: {2, 7}, Pra: {1, 8}, Uj: {12}, Nij: {6}, UjWilat: {11}, UjPhimuk: {1}, MahaJak: {9}, JulaJak: {3}, RachaChok: {4}, TheviChok: {10}},
		model.Saturn:  {Kaset: {10}, Pra: {4}, Uj: {7}, Nij: {1}, UjWilat: {6}, UjPhimuk: {8}, MahaJak: {2}, JulaJak: {8}, RachaChok: {8}, TheviChok: {2}},
		model.Rahu:    {Kaset: {11}, Pra: {5}, Uj: {8}, Nij: {2}, UjWilat: {7}, UjPhimuk: {9}, MahaJak: {10}, JulaJak: {4}, RachaChok: {7}, TheviChok: {1}},
		model.Ketu:    {},
		model.Uranus:  {},
		model.Lagna:   {},
	} {
		got := map[string][]int{}
		for s := 1; s <= 12; s++ {
			for _, d := range dignities(b, s, 0, false) {
				got[d] = append(got[d], s)
			}
		}
		if len(got) != len(want) {
			t.Errorf("%s: got %v", b, got)
		}
		for name, signs := range want {
			if !slices.Equal(got[name], signs) {
				t.Errorf("%s %s = %v, want %v", b, name, got[name], signs)
			}
		}
	}
}

// Bug: Saturn and Rahu both owned Aquarius.
func TestAquariusHasOneLord(t *testing.T) {
	if SignLord(11) != model.Rahu || slices.Contains(dignities(model.Saturn, 11, 5, true), Kaset) ||
		!slices.Contains(dignities(model.Rahu, 11, 5, true), Kaset) {
		t.Error("Aquarius must belong to Rahu alone")
	}
	if got := lordships(model.Saturn, 1); !slices.Equal(got, []int{10}) {
		t.Errorf("Saturn rules %v from Aries", got)
	}
}

// Bug: มหานิจ was defined but never reported.
func TestDeepExaltationAndFall(t *testing.T) {
	for _, c := range []struct {
		b    model.Body
		sign int
		deg  float64
		want string
	}{
		{model.Sun, 1, 10, MahaUj}, {model.Sun, 1, 9, MahaUj}, {model.Sun, 1, 11, MahaUj},
		{model.Sun, 1, 11.1, Uj}, {model.Sun, 1, 8.9, Uj},
		{model.Sun, 7, 10, MahaNij}, {model.Sun, 7, 12, Nij},
		{model.Moon, 8, 3, MahaNij}, {model.Mars, 4, 28.5, MahaNij}, {model.Mars, 10, 29.5, Uj},
		{model.Mercury, 12, 15, MahaNij}, {model.Jupiter, 10, 5, MahaNij}, {model.Venus, 6, 27, MahaNij},
		{model.Saturn, 1, 20, MahaNij}, {model.Rahu, 8, 0, Uj}, {model.Rahu, 2, 0, Nij},
	} {
		got := dignities(c.b, c.sign, c.deg, true)
		if got[0] != c.want || slices.Contains(got[1:], Uj) || slices.Contains(got[1:], Nij) {
			t.Errorf("%s sign %d %v° = %v, want %s", c.b, c.sign, c.deg, got, c.want)
		}
	}
	// A stretched D9 degree is not a real degree.
	if got := dignities(model.Sun, 1, 10, false); got[0] != Uj {
		t.Errorf("without a real degree = %v", got)
	}
}

func TestMoolaRange(t *testing.T) {
	for deg, want := range map[float64]bool{15.9: false, 16: true, 19.9: true, 20: false} {
		if got := slices.Contains(dignities(model.Mercury, 6, deg, true), Moola); got != want {
			t.Errorf("Mercury %v° Virgo moola = %v", deg, got)
		}
	}
}

func TestCombustion(t *testing.T) {
	for _, c := range []struct {
		b     model.Body
		lon   float64
		sun   float64
		retro bool
		want  bool
	}{
		{model.Moon, 12, 0, false, true}, {model.Moon, 12.1, 0, false, false},
		{model.Mars, 17, 0, false, true}, {model.Jupiter, 11.1, 0, false, false}, {model.Saturn, 15, 0, true, true},
		{model.Mercury, 13, 0, false, true}, {model.Mercury, 13, 0, true, false}, {model.Mercury, 12, 0, true, true},
		{model.Venus, 9, 0, false, true}, {model.Venus, 9, 0, true, false}, {model.Venus, 8, 0, true, true},
		{model.Venus, 355, 4, false, true}, // across 0°
		{model.Uranus, 0, 0, false, false}, {model.Rahu, 0, 0, true, false}, {model.Ketu, 0, 0, true, false},
		{model.Sun, 0, 0, false, false}, {model.Lagna, 0, 0, false, false},
	} {
		if got := isCombust(model.Position{Body: c.b, Longitude: c.lon, Retrograde: c.retro}, c.sun); got != c.want {
			t.Errorf("%s at %v, Sun %v, retro %v = %v", c.b, c.lon, c.sun, c.retro, got)
		}
	}
	// Combustion happens in the sky, so it is the same in every wheel.
	c := mustBuild(t, 5, spread(map[model.Body]float64{model.Sun: 40, model.Venus: 45, model.Mars: 80}))
	for _, d := range []model.Division{c.D1, c.D3, c.D9} {
		if !get(t, d, model.Venus).Combust || get(t, d, model.Mars).Combust {
			t.Errorf("%s: combustion differs from the sky", d.Name)
		}
	}
}
