package chart

import (
	"testing"

	"aetoxastro/internal/model"
)

func signsOnly(lagna int, s signsOf) model.Division {
	d := model.Division{LagnaSign: lagna}
	for b, sign := range s {
		d.Placements = append(d.Placements, model.Placement{Position: model.Position{Body: b}, Sign: sign})
	}
	return d
}

func TestTanuSet(t *testing.T) {
	for _, c := range []struct {
		name          string
		lagna         int
		signs         signsOf
		first, second int
		want          model.Body
	}{
		// The worked example on baankhunyai.com: 5 x 12 = 60, remainder 4.
		{"published example", 3, signsOf{model.Mercury: 7, model.Venus: 6}, 5, 12, model.Mercury},
		{"remainder 0 is Saturn", 1, signsOf{model.Mars: 7, model.Venus: 7}, 7, 1, model.Saturn},
		{"lord in the lagna", 5, signsOf{model.Sun: 5}, 1, 1, model.Sun},
		{"lord in its other sign", 1, signsOf{model.Mars: 8}, 8, 1, model.Sun},
		// Rahu hosts Aquarius: 9 x 5 = 45, remainder 3. With Saturn it would be 9.
		{"lord in Aquarius goes to Rahu", 3, signsOf{model.Mercury: 11, model.Rahu: 3, model.Saturn: 11}, 9, 5, model.Mars},
		// MyHora, 15 April 2024 02:50. With Saturn as the lord it would be the Sun.
		{"Aquarius lagna goes to Rahu", 11, signsOf{model.Rahu: 12, model.Jupiter: 1, model.Saturn: 11}, 2, 2, model.Mercury},
		{"Rahu in an Aquarius lagna", 11, signsOf{model.Rahu: 11, model.Saturn: 5}, 1, 1, model.Sun},
	} {
		r, err := FindTanuSet(signsOnly(c.lagna, c.signs))
		if err != nil {
			t.Errorf("%s: %v", c.name, err)
			continue
		}
		if r.Body != c.want || r.FirstCount != c.first || r.SecondCount != c.second ||
			r.Product != c.first*c.second || r.Remainder != r.Product%7 {
			t.Errorf("%s: %+v, want %s from %d x %d", c.name, r, c.want, c.first, c.second)
		}
	}
}

func TestTanuSetErrors(t *testing.T) {
	for _, d := range []model.Division{
		{}, {LagnaSign: 13}, signsOnly(1, nil), signsOnly(1, signsOf{model.Mars: 2}), signsOnly(1, signsOf{model.Mars: 13}),
	} {
		if r, err := FindTanuSet(d); err == nil {
			t.Errorf("lagna %d: no error, got %+v", d.LagnaSign, r)
		}
	}
}

func TestTanuSetOnEveryWheel(t *testing.T) {
	for lon := range 360 {
		c := mustBuild(t, float64(lon), spread(map[model.Body]float64{model.Saturn: float64(lon * 5 % 360)}))
		for _, d := range []model.Division{c.D1, c.D3, c.D9} {
			r, err := FindTanuSet(d)
			if err != nil || r.Body == model.Rahu || BodyName(r.Body) == "" {
				t.Fatalf("lagna %d %s: %+v %v", lon, d.Name, r, err)
			}
		}
	}
}
