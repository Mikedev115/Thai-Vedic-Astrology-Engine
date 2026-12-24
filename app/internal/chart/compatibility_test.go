package chart

import (
	"math"
	"testing"

	"aetoxastro/internal/model"
)

func withMoon(lon float64) model.Chart {
	p := locate(lon)
	s, deg := d1.place(p)
	return model.Chart{D1: model.Division{Placements: []model.Placement{{
		Position: model.Position{Body: model.Moon, Longitude: lon},
		Sign:     s + 1, DegreeInSign: deg, Nakshatra: p.nakshatra(), Pada: p.pada(),
	}}}}
}

func kootas(t *testing.T, a, b float64) (map[string]float64, Ashtakoota) {
	t.Helper()
	r, err := Compatibility(withMoon(a), withMoon(b))
	if err != nil {
		t.Fatal(err)
	}
	m := map[string]float64{}
	for _, k := range r.Kootas {
		m[k.Key] = k.Score
	}
	return m, r
}

func TestAshtakootaExample(t *testing.T) {
	// Groom 5° Aries (Ashwini), bride 5° Leo (Magha), worked out by hand.
	got, r := kootas(t, 5, 125)
	for key, want := range map[string]float64{
		"varna": 1, "vashya": 0,
		"tara": 0, // 1 to 10 leaves 1, 10 to 1 is the 19th and leaves 1
		"yoni": 2, "maitri": 5, "gana": 1, "bhakoot": 0, "nadi": 8,
	} {
		if got[key] != want {
			t.Errorf("%s = %v, want %v", key, got[key], want)
		}
	}
	if r.Total != 17 || r.Max != 36 || len(r.Kootas) != 8 {
		t.Errorf("total %v of %v", r.Total, r.Max)
	}
}

func TestAshtakootaProperties(t *testing.T) {
	for i := range 216 {
		for j := range 216 {
			a, b := float64(i)*10/6+0.1, float64(j)*10/6+0.1
			x, rx := kootas(t, a, b)
			y, _ := kootas(t, b, a)
			sum, full := 0.0, 0.0
			for _, k := range rx.Kootas {
				if k.Score < 0 || k.Score > k.Max {
					t.Fatalf("%v %v: %s = %v", a, b, k.Key, k.Score)
				}
				if k.Key != "varna" && x[k.Key] != y[k.Key] {
					t.Fatalf("%v %v: %s depends on the order", a, b, k.Key)
				}
				sum, full = sum+k.Score, full+k.Max
			}
			if sum != rx.Total || full != 36 {
				t.Fatalf("%v %v: total %v, parts %v, max %v", a, b, rx.Total, sum, full)
			}
		}
	}
}

func TestBhakoot(t *testing.T) {
	for d, want := range [12]float64{7, 0, 7, 7, 0, 0, 7, 0, 0, 7, 7, 0} { // 1st to 12th sign
		if got, _ := kootas(t, 1, float64(d)*30+1); got["bhakoot"] != want {
			t.Errorf("sign %d: %v, want %v", d+1, got["bhakoot"], want)
		}
	}
}

// Bug: vashya compared sign numbers instead of the five groups.
func TestVashyaGroups(t *testing.T) {
	for _, c := range []struct {
		lon   float64
		group int
	}{
		{1, quadruped}, {31, quadruped}, {61, human}, {91, water}, {121, wild}, {151, human}, {181, human},
		{211, insect}, {254.9, human}, {255, quadruped}, {284.9, quadruped}, {285, water}, {301, human}, {331, water},
	} {
		if got := vashyaOf(withMoon(c.lon).D1.Placements[0]); got != c.group {
			t.Errorf("%v = %s", c.lon, vashyaNames[got])
		}
	}
	for i := range 5 {
		for j := range 5 {
			if vashyaScores[i][j] != vashyaScores[j][i] {
				t.Errorf("vashya %d %d is not symmetric", i, j)
			}
		}
	}
}

func TestYoniMatrix(t *testing.T) {
	enemies := map[[2]int]bool{{0, 8}: true, {1, 13}: true, {2, 11}: true, {3, 12}: true, {4, 10}: true, {5, 6}: true, {7, 9}: true}
	for i := range 14 {
		for j := range 14 {
			s := yoniScores[i][j]
			if s != yoniScores[j][i] {
				t.Errorf("yoni %d %d is not symmetric", i, j)
			}
			if (s == 4) != (i == j) || (s == 0) != (enemies[[2]int{i, j}] || enemies[[2]int{j, i}]) {
				t.Errorf("%s-%s = %v", yoniNames[i], yoniNames[j], s)
			}
		}
	}
}

// The matrix published on onlinejyotish.com, Sun to Saturn.
func TestMaitriMatchesPublishedTable(t *testing.T) {
	want := [7][7]float64{
		{5, 5, 5, 4, 5, 0, 0},
		{5, 5, 4, 1, 4, 0.5, 0.5},
		{5, 4, 5, 0.5, 5, 3, 0.5},
		{4, 1, 0.5, 5, 0.5, 5, 4},
		{5, 4, 5, 0.5, 5, 0.5, 3},
		{0, 0.5, 3, 5, 0.5, 5, 5},
		{0, 0.5, 0.5, 4, 3, 5, 5},
	}
	for i, a := range model.Planets[:7] {
		for j, b := range model.Planets[:7] {
			if got := maitri(a, b); got != want[i][j] {
				t.Errorf("%s-%s = %v, want %v", a, b, got, want[i][j])
			}
		}
	}
}

// In the koota Saturn, not Rahu, rules Aquarius.
func TestKootaAquariusIsSaturn(t *testing.T) {
	r, err := Compatibility(withMoon(301), withMoon(271))
	if err != nil || r.Kootas[4].A != BodyName(model.Saturn) || r.Kootas[4].Score != 5 {
		t.Errorf("%+v %v", r.Kootas, err)
	}
}

func TestTraitCounts(t *testing.T) {
	var gana, nadi [3]int
	for _, n := range nakshatraTraits {
		gana[n.gana]++
		nadi[n.nadi]++
	}
	if gana != [3]int{9, 9, 9} || nadi != [3]int{9, 9, 9} {
		t.Errorf("gana %v nadi %v, want nine each", gana, nadi)
	}
}

func TestCompatibilityNeedsMoon(t *testing.T) {
	bad := withMoon(10)
	bad.D1.Placements[0].Nakshatra = 0
	for _, c := range []model.Chart{{}, bad} {
		if _, err := Compatibility(withMoon(10), c); err == nil {
			t.Error("no error for a chart without a Moon")
		}
		if _, err := Compatibility(c, withMoon(10)); err == nil {
			t.Error("no error for a chart without a Moon")
		}
	}
	if _, r := kootas(t, 10, 10); math.IsNaN(r.Total) {
		t.Error("total is NaN")
	}
}
