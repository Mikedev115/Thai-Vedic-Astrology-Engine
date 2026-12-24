package chart

import (
	"math"
	"testing"

	"aetoxastro/internal/model"
)

// D1 names it, also after the houses are counted from another lagna; the
// stretched wheels do not.
func TestPoisonInPlacements(t *testing.T) {
	c := mustBuild(t, 245, spread(map[model.Body]float64{model.Mars: 135, model.Moon: 45, model.Sun: 40}))
	want := map[model.Body]string{model.Lagna: PoisonNaga, model.Mars: PoisonGaruda, model.Moon: PoisonGaruda, model.Venus: ""}
	for b, kind := range want {
		if got := get(t, c.D1, b).Poison; got != kind {
			t.Errorf("%s: got %q, want %q", b, got, kind)
		}
	}
	for i, p := range HousesFrom(3, c.D1.Placements) {
		if p.Poison != c.D1.Placements[i].Poison {
			t.Errorf("HousesFrom changed the poison of %s", p.Body)
		}
	}
	for _, d := range []model.Division{c.D3, c.D9} {
		for _, p := range d.Placements {
			if p.Poison != "" {
				t.Errorf("%s in %s has %q", p.Body, d.Name, p.Poison)
			}
		}
	}
}

func TestPoison(t *testing.T) {
	const n, g, d = PoisonNaga, PoisonGaruda, PoisonDog
	want := [12][3]string{
		{n, "", ""}, {"", g, ""}, {"", "", d}, // Aries, Taurus, Gemini
		{"", "", d}, {"", g, ""}, {n, "", ""}, // Cancer, Leo, Virgo
		{"", g, ""}, {"", "", d}, {n, "", ""}, // Libra, Scorpio, Sagittarius
		{"", "", d}, {"", g, ""}, {n, "", ""}, // Capricorn, Aquarius, Pisces
	}
	for s := range want {
		for part, kind := range want[s] {
			from := float64(s*30 + part*10)
			// The first point belongs to the decanate, the last one to the next.
			for _, lon := range []float64{from, from + 5, from + 10 - 1.0/3600} {
				if got := Poison(lon); got != kind {
					t.Errorf("%v° (%s): got %q, want %q", lon, SignName(s+1), got, kind)
				}
			}
		}
	}
	// A boundary that was missed only through floating point counts as reached.
	if got := Poison(math.Nextafter(10, 0)); got != "" {
		t.Errorf("just under 10° Aries: got %q", got)
	}
	if got := Poison(math.Nextafter(360, 0)); got != PoisonNaga {
		t.Errorf("just under 360°: got %q", got)
	}
}
