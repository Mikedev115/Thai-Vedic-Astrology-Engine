package chart

import (
	"testing"

	"aetoxastro/internal/model"
)

// partnerChart has a lagna sign, a Moon at a longitude, and every other planet in
// the sign that at gives, or in Aries.
func partnerChart(lagna int, moon float64, at map[model.Body]int) model.Chart {
	p := locate(moon)
	s, deg := d1.place(p)
	d := model.Division{LagnaSign: lagna}
	for _, b := range model.Planets {
		x := model.Placement{Position: model.Position{Body: b}, Sign: max(at[b], 1), Nakshatra: 1, Pada: 1}
		if b == model.Moon {
			x.Longitude, x.Sign, x.DegreeInSign, x.Nakshatra, x.Pada = moon, s+1, deg, p.nakshatra(), p.pada()
		}
		d.Placements = append(d.Placements, x)
	}
	return model.Chart{D1: d}
}

func rulesOf(t *testing.T, a, b model.Chart) map[string]Rule {
	t.Helper()
	list, err := Compatibility(a, b)
	if err != nil || len(list) != 5 {
		t.Fatal(list, err)
	}
	m := map[string]Rule{}
	for _, r := range list {
		if r.Met != (r.Text != "") || r.Name == "" || r.A == "" || r.B == "" || r.Met && r.Relation == "" {
			t.Errorf("%+v", r)
		}
		m[r.Key] = r
	}
	return m
}

// duangtamra.com: an Aquarius lagna goes with Aries, Gemini, Leo, Libra and Sagittarius.
func TestLagnaSompongOfAquarius(t *testing.T) {
	good := map[int]bool{1: true, 3: true, 5: true, 7: true, 9: true}
	for s := 1; s <= 12; s++ {
		if r := rulesOf(t, partnerChart(11, 1, nil), partnerChart(s, 1, nil))["lagna"]; r.Met != good[s] {
			t.Errorf("%s: %+v", SignName(s), r)
		}
	}
}

func TestMoonSompong(t *testing.T) {
	for d, want := range [12]bool{true, false, false, false, false, true, true, true, false, false, false, false} {
		if r := rulesOf(t, partnerChart(1, 1, nil), partnerChart(1, float64(d)*30+1, nil))["moon"]; r.Met != want {
			t.Errorf("sign %d: %+v", d+1, r)
		}
	}
}

func TestRelation(t *testing.T) {
	for want, s := range map[string][2]int{
		"ร่วมราศี": {4, 4}, "เล็งกัน เป็น 7 แก่กัน": {10, 4}, "เป็น 6 และ 8 แก่กัน": {12, 5}, "เป็น 12 และ 2 แก่กัน": {1, 12},
	} {
		if got := relation(s[0], s[1]); got != want {
			t.Errorf("%v = %s, want %s", s, got, want)
		}
	}
}

// Lagnas Aries (Mars; กดุมภะ Taurus, Venus) and Aquarius (Rahu; กดุมภะ Pisces, Jupiter).
func TestLordsOnTheOtherLagna(t *testing.T) {
	const away = 6
	for _, c := range []struct {
		mars, rahu, venus, jupiter int
		lord, wealth               string
	}{
		{away, away, away, away, "", ""},
		{11, away, away, 1, "คนที่ 2 รักคนที่ 1 มาก", "คนที่ 1 ควรเป็นผู้เก็บรักษาทรัพย์"},
		{away, 1, 11, away, "คนที่ 1 รักคนที่ 2 มาก", "คนที่ 2 ควรเป็นผู้เก็บรักษาทรัพย์"},
		{11, 1, 11, 1, "เป็นคู่แท้ รักใคร่ปรองดองกันจนแก่เฒ่า", "ช่วยกันเก็บรักษาทรัพย์ มั่งคั่งยั่งยืน"},
	} {
		got := rulesOf(t, partnerChart(1, 1, map[model.Body]int{model.Mars: c.mars, model.Venus: c.venus}),
			partnerChart(11, 1, map[model.Body]int{model.Rahu: c.rahu, model.Jupiter: c.jupiter}))
		if got["lord"].Text != c.lord || got["wealth"].Text != c.wealth {
			t.Errorf("%+v: %+v %+v", c, got["lord"], got["wealth"])
		}
	}
}

// One navamsa of 108 is one sign, one nakshatra and one sign of D9.
func TestMoonNavamsa(t *testing.T) {
	for i := range 108 {
		for j := range 108 {
			a, b := partnerChart(1, float64(i)*navamsa+1, nil), partnerChart(1, float64(j)*navamsa+1, nil)
			r := rulesOf(t, a, b)["moonNavamsa"]
			if r.Met != (i == j) {
				t.Fatalf("%d %d: %+v", i, j, r)
			}
			if s, _ := d9.place(locate(float64(i)*navamsa + 1)); r.A != SignName(s+1) {
				t.Fatalf("%d: %s, want %s", i, r.A, SignName(s+1))
			}
		}
	}
}

// Swapping the two people changes who is meant, never whether a rule is met.
func TestCompatibilitySwapped(t *testing.T) {
	for i := range 144 {
		a := partnerChart(i%12+1, float64(i)*2.4, map[model.Body]int{model.Mars: i%7 + 1, model.Venus: i%5 + 3})
		b := partnerChart(i/12+1, float64(i)*7.1/3, map[model.Body]int{model.Rahu: i%11 + 1, model.Jupiter: i%9 + 2})
		x, y := rulesOf(t, a, b), rulesOf(t, b, a)
		for key := range x {
			if x[key].Met != y[key].Met || x[key].A != y[key].B {
				t.Errorf("%d %s: %+v %+v", i, key, x[key], y[key])
			}
		}
	}
}

func TestCompatibilityNeedsWholeCharts(t *testing.T) {
	good := partnerChart(1, 10, nil)
	noLagna, noPada, noLord := partnerChart(0, 10, nil), partnerChart(1, 10, nil), partnerChart(1, 10, nil)
	for i := range noPada.D1.Placements {
		noPada.D1.Placements[i].Pada = 0
	}
	noLord.D1.Placements = noLord.D1.Placements[:2] // Sun and Moon
	for i, bad := range []model.Chart{{}, noLagna, noPada, noLord} {
		if _, err := Compatibility(good, bad); err == nil {
			t.Errorf("%d: no error for the second chart", i)
		}
		if _, err := Compatibility(bad, good); err == nil {
			t.Errorf("%d: no error for the first chart", i)
		}
	}
}
