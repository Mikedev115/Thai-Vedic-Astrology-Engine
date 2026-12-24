package chart

import (
	"encoding/json"
	"math"
	"reflect"
	"slices"
	"strings"
	"testing"
	"time"

	"aetoxastro/internal/model"
)

// All positions and dates in these tests are invented.
var testMoment = time.Date(2001, 3, 4, 5, 6, 0, 0, time.UTC)

// spread is a neutral set of positions; tests override what they need.
func spread(over map[model.Body]float64) []model.Position {
	lon := map[model.Body]float64{
		model.Sun: 40, model.Moon: 100, model.Mars: 205, model.Mercury: 55, model.Jupiter: 310,
		model.Venus: 75, model.Saturn: 160, model.Rahu: 230, model.Ketu: 20, model.Uranus: 340,
	}
	for b, l := range over {
		lon[b] = l
	}
	out := []model.Position{}
	for _, b := range model.Planets {
		out = append(out, model.Position{Body: b, Longitude: lon[b], Speed: 1})
	}
	return out
}

func mustBuild(t *testing.T, lagna float64, pos []model.Position) model.Chart {
	t.Helper()
	c, err := Build(model.BirthData{Name: "ทดสอบ"}, testMoment, lagna, pos)
	if err != nil {
		t.Fatal(err)
	}
	return c
}

func get(t *testing.T, d model.Division, b model.Body) model.Placement {
	t.Helper()
	for _, p := range d.Placements {
		if p.Body == b {
			return p
		}
	}
	t.Fatalf("%s not in %s", b, d.Name)
	return model.Placement{}
}

func TestBuildShape(t *testing.T) {
	pos := spread(nil)
	slices.Reverse(pos)
	before := slices.Clone(pos)
	c := mustBuild(t, 123, pos)
	if !reflect.DeepEqual(pos, before) {
		t.Error("Build changed its input")
	}
	if c.Taksa != nil || c.Birth.Name != "ทดสอบ" || !c.Moment.Equal(testMoment) || c.Moment.Location() != time.UTC {
		t.Errorf("chart header is wrong: %+v", c.Birth)
	}
	want := append([]model.Body{model.Lagna}, model.Planets...)
	for _, d := range []model.Division{c.D1, c.D3, c.D9} {
		got := []model.Body{}
		for _, p := range d.Placements {
			got = append(got, p.Body)
		}
		if !slices.Equal(got, want) {
			t.Errorf("%s order = %v", d.Name, got)
		}
		if l := d.Placements[0]; l.House != 1 || l.Sign != d.LagnaSign {
			t.Errorf("%s lagna is in house %d", d.Name, l.House)
		}
	}
	raw, err := json.Marshal(c)
	if err != nil {
		t.Fatal(err)
	}
	if s := strings.Replace(string(raw), `"taksa":null`, "", 1); strings.Contains(s, "null") {
		t.Error("a list is encoded as null; the UI expects []")
	}
}

func TestBuildRejectsBadInput(t *testing.T) {
	bad := func(b model.Body, lon float64) []model.Position { return spread(map[model.Body]float64{b: lon}) }
	speed := spread(nil)
	speed[3].Speed = math.NaN()
	for name, c := range map[string]struct {
		moment time.Time
		lagna  float64
		pos    []model.Position
	}{
		"no moment":      {time.Time{}, 10, spread(nil)},
		"lagna NaN":      {testMoment, math.NaN(), spread(nil)},
		"lagna 360":      {testMoment, 360, spread(nil)},
		"negative":       {testMoment, 10, bad(model.Sun, -0.1)},
		"infinite":       {testMoment, 10, bad(model.Moon, math.Inf(1))},
		"NaN":            {testMoment, 10, bad(model.Moon, math.NaN())},
		"bad speed":      {testMoment, 10, speed},
		"missing Uranus": {testMoment, 10, spread(nil)[:9]},
		"empty":          {testMoment, 10, nil},
		"duplicate":      {testMoment, 10, append(spread(nil), model.Position{Body: model.Sun})},
		"unknown":        {testMoment, 10, append(spread(nil), model.Position{Body: "Pluto"})},
		"lagna in pos":   {testMoment, 10, append(spread(nil), model.Position{Body: model.Lagna})},
	} {
		if _, err := Build(model.BirthData{}, c.moment, c.lagna, c.pos); err == nil {
			t.Errorf("%s: no error", name)
		}
	}
}

func TestDivisionSigns(t *testing.T) {
	for _, c := range []struct {
		lon        float64
		d1, d3, d9 int
	}{
		{0, 1, 1, 1}, {10, 1, 5, 4}, {20, 1, 9, 7}, {29.9, 1, 9, 9},
		{30, 2, 2, 10}, {45, 2, 6, 2}, {60, 3, 3, 7}, {89, 3, 11, 3},
		{90, 4, 4, 4}, {119, 4, 12, 12}, {359.9, 12, 8, 12},
	} {
		p := locate(c.lon)
		for _, w := range []struct {
			d    division
			want int
		}{{d1, c.d1}, {d3, c.d3}, {d9, c.d9}} {
			if s, _ := w.d.place(p); s+1 != w.want {
				t.Errorf("%v in %s = sign %d, want %d", c.lon, w.d.name, s+1, w.want)
			}
		}
	}
}

// Bug: at boundaries int(x/(30/9)) could give navamsa 9 and x/13.33 nakshatra 27.
func TestExactBoundaries(t *testing.T) {
	for k := range 108 {
		exact := float64(k) * 10 / 3
		minutes := float64(k*200) / 60 // the same point built from arc minutes
		summed := 0.0                  // and with accumulated rounding error
		for range k {
			summed += 10.0 / 3
		}
		for _, lon := range []float64{exact, minutes, summed, math.Nextafter(exact, 400), math.Max(0, math.Nextafter(exact, -1))} {
			p := locate(lon)
			if p.nav != k || p.off < 0 || p.off > 1e-9 {
				t.Errorf("%.17g: navamsa %d offset %g, want %d", lon, p.nav, p.off, k)
			}
			if p.nakshatra() != k/4+1 || p.pada() != k%4+1 {
				t.Errorf("%.17g: nakshatra %d pada %d", lon, p.nakshatra(), p.pada())
			}
		}
		if below := locate(math.Mod(exact-1e-6+360, 360)); below.nav != (k+107)%108 {
			t.Errorf("just below %v: navamsa %d", exact, below.nav)
		}
	}
	if p := locate(math.Nextafter(360, 0)); p.nav != 0 || p.lon != 0 {
		t.Errorf("a hair below 360 = %+v, want 0", p)
	}
}

func TestEveryLongitude(t *testing.T) {
	for i := range 36000 {
		lon := float64(i) / 100
		p := locate(lon)
		if n, d := p.nakshatra(), p.pada(); n < 1 || n > 27 || d < 1 || d > 4 {
			t.Fatalf("%v: nakshatra %d pada %d", lon, n, d)
		}
		for _, d := range []division{d1, d3, d9} {
			s, deg := d.place(p)
			if s < 0 || s > 11 || deg < 0 || deg >= 30 {
				t.Fatalf("%v in %s: sign %d degree %v", lon, d.name, s, deg)
			}
		}
		if i%50 != 0 {
			continue
		}
		c := mustBuild(t, lon, spread(map[model.Body]float64{model.Moon: math.Mod(lon*7, 360), model.Mars: 359.99 - lon}))
		for _, d := range []model.Division{c.D1, c.D3, c.D9} {
			ruled := []int{}
			for _, x := range d.Placements {
				if x.House < 1 || x.House > 12 || x.House != (x.Sign-d.LagnaSign+12)%12+1 {
					t.Fatalf("%v %s %s: house %d", lon, d.Name, x.Body, x.House)
				}
				if got := float64(x.Sign-1)*30 + x.DegreeInSign; math.Abs(got-x.Longitude) > 1e-9 {
					t.Fatalf("%v %s %s: longitude %v but sign gives %v", lon, d.Name, x.Body, x.Longitude, got)
				}
				ruled = append(ruled, x.Lordships...)
			}
			slices.Sort(ruled)
			if !slices.Equal(slices.Compact(ruled), []int{1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12}) {
				t.Fatalf("%v %s: houses ruled = %v", lon, d.Name, ruled)
			}
		}
	}
}

// Bug: the D3 and D9 wheels showed D1 houses.
func TestDivisionsHaveTheirOwnReading(t *testing.T) {
	// Lagna 15° Aries: D3 Leo, D9 Leo. Sun 5° Leo: D3 Leo, D9 Taurus.
	c := mustBuild(t, 15, spread(map[model.Body]float64{model.Sun: 125}))
	for _, w := range []struct {
		d            model.Division
		lagna, house int
		rules        []int
		dignity      []string
	}{
		{c.D1, 1, 5, []int{5}, []string{Kaset, Moola}},
		{c.D3, 5, 1, []int{1}, []string{Kaset}},
		{c.D9, 5, 10, []int{1}, []string{}},
	} {
		s := get(t, w.d, model.Sun)
		if w.d.LagnaSign != w.lagna || s.House != w.house || !slices.Equal(s.Lordships, w.rules) || !slices.Equal(s.Dignities, w.dignity) {
			t.Errorf("%s: lagna %d, Sun %+v", w.d.Name, w.d.LagnaSign, s)
		}
	}
	// Sun 5° Leo and Moon 15° Taurus: 80° apart in D1, together in D9 (Taurus).
	c = mustBuild(t, 15, spread(map[model.Body]float64{model.Sun: 125, model.Moon: 45}))
	for _, w := range []struct {
		d    model.Division
		want bool
	}{{c.D1, false}, {c.D9, true}} {
		got := slices.ContainsFunc(w.d.Aspects, func(a model.Aspect) bool {
			return a.A == model.Sun && a.B == model.Moon && a.Angle == 0
		})
		if got != w.want {
			t.Errorf("%s: Sun and Moon together = %v", w.d.Name, got)
		}
	}
}

func TestVargottama(t *testing.T) {
	c := mustBuild(t, 1, spread(map[model.Body]float64{model.Mars: 44, model.Ketu: 89}))
	for b, want := range map[model.Body]bool{model.Lagna: true, model.Mars: true, model.Ketu: true, model.Venus: false} {
		if got := slices.Contains(get(t, c.D9, b).Dignities, Vargottama); got != want {
			t.Errorf("%s vargottama = %v", b, got)
		}
		if got := slices.Contains(get(t, c.D1, b).Dignities, Vargottama); got != want {
			t.Errorf("%s vargottama in D1 = %v", b, got)
		}
		if slices.Contains(get(t, c.D3, b).Dignities, Vargottama) {
			t.Errorf("%s: vargottama does not belong to D3", b)
		}
	}
}

func TestExtras(t *testing.T) {
	c := mustBuild(t, 15, spread(nil)) // lagna in Aries, D3 Leo, D9 Leo
	extras := []model.Position{{Body: model.Neptune, Longitude: 270}, {Body: model.Pluto, Longitude: 125}, {Body: model.Tenth, Longitude: 285}}
	got, err := WithExtras(c, extras)
	if err != nil {
		t.Fatal(err)
	}
	for _, w := range []struct {
		d            model.Division
		signs, house [3]int
	}{
		{got.D1, [3]int{10, 5, 10}, [3]int{10, 5, 10}},
		{got.D3, [3]int{10, 5, 2}, [3]int{6, 1, 10}},
		{got.D9, [3]int{10, 2, 2}, [3]int{6, 10, 10}},
	} {
		for i, p := range w.d.Extras {
			if p.Body != model.Extras[i] || p.Sign != w.signs[i] || p.House != w.house[i] {
				t.Errorf("%s %s: sign %d, house %d", w.d.Name, p.Body, p.Sign, p.House)
			}
		}
	}
	if d := got.D1.Extras[0].Dignities; !slices.Equal(d, []string{Uj, Vargottama}) {
		t.Errorf("Neptune at 0° Capricorn: %v", d)
	}
	// Nothing else changes, and the input stays as it was.
	got.D1.Extras, got.D3.Extras, got.D9.Extras = []model.Placement{}, []model.Placement{}, []model.Placement{}
	if !reflect.DeepEqual(got, c) {
		t.Error("the extra points changed the chart")
	}
	extras[1].Longitude = 360
	for _, bad := range [][]model.Position{nil, extras, {extras[1], extras[0], extras[2]}} {
		if _, err := WithExtras(c, bad); err == nil {
			t.Errorf("%v was accepted", bad)
		}
	}
}

func TestHousesFrom(t *testing.T) {
	c := mustBuild(t, 5, spread(nil))
	orig := mustBuild(t, 5, spread(nil)).D1.Placements
	got := HousesFrom(7, c.D1.Placements)
	for i, p := range got {
		if p.House != (p.Sign-7+12)%12+1 || !slices.Equal(p.Lordships, lordships(p.Body, 7)) {
			t.Errorf("%s: house %d rules %v", p.Body, p.House, p.Lordships)
		}
		if len(p.Dignities) > 0 {
			got[i].Dignities[0] = "changed"
		}
	}
	if !reflect.DeepEqual(c.D1.Placements, orig) {
		t.Error("HousesFrom changed its input")
	}
}

func TestNames(t *testing.T) {
	seen := map[string]bool{}
	check := func(n string) {
		if n == "" || seen[n] {
			t.Errorf("name %q is empty or repeated", n)
		}
		seen[n] = true
	}
	for i := 1; i <= 12; i++ {
		check(SignName(i))
		check(HouseName(i))
	}
	for i := 1; i <= 27; i++ {
		check(NakshatraName(i))
	}
	for _, b := range append(append([]model.Body{model.Lagna}, model.Planets...), model.Extras...) {
		check(BodyName(b))
	}
	if SignName(0)+SignName(13)+HouseName(-1)+NakshatraName(28)+BodyName("x")+string(SignLord(0)) != "" {
		t.Error("out of range must give an empty name")
	}
}
