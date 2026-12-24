package chart

import (
	"math"
	"testing"

	"aetoxastro/internal/model"
)

func at(b model.Body, lon float64) model.Placement {
	return model.Placement{Position: model.Position{Body: b, Longitude: lon}}
}

func TestAspects(t *testing.T) {
	for _, c := range []struct {
		a, b, orb float64
		angle     int // -1 means none
		off       float64
	}{
		{0, 0, 0, 0, 0}, {359, 1, 0, 0, 2}, {1, 359, 0, 0, 2}, {356, 4, 0, 0, 8}, {355.9, 4, 0, -1, 0},
		{350, 50, 0, 60, 0}, {350, 57, 0, -1, 0}, {355, 92, 0, 90, 7}, {300, 60, 0, 120, 0},
		{0, 180, 0, 180, 0}, {10, 183, 0, 180, 7}, {183, 10, 0, 180, 7},
		{0, 5, 3, -1, 0}, {0, 3, 3, 0, 3}, {0, 5, -1, 0, 5}, {0, 5, math.NaN(), 0, 5},
		{0, 78, 30, 90, 12}, // a wide orb still gives one aspect, the closest
	} {
		got, ok := aspectBetween(at(model.Sun, c.a), at(model.Moon, c.b), c.orb)
		if ok != (c.angle >= 0) || ok && (got.Angle != c.angle || math.Abs(got.Orb-c.off) > 1e-9) {
			t.Errorf("%v-%v orb %v = %+v %v, want %d", c.a, c.b, c.orb, got, ok, c.angle)
		}
	}
}

func TestAspectsAreSymmetric(t *testing.T) {
	for i := range 720 {
		for j := 0; j < 720; j += 7 {
			x, y := at(model.Sun, float64(i)/2), at(model.Mars, float64(j)/2)
			a, okA := aspectBetween(x, y, 0)
			b, okB := aspectBetween(y, x, 0)
			if okA != okB || a.Angle != b.Angle || a.Orb != b.Orb || okA && (a.A != b.B || a.B != b.A) {
				t.Fatalf("%v %v: %+v and %+v", x.Longitude, y.Longitude, a, b)
			}
		}
	}
}

func TestCrossAspects(t *testing.T) {
	a := []model.Placement{at(model.Sun, 10), at(model.Moon, 100)}
	b := []model.Placement{at(model.Lagna, 11), at(model.Sun, 10), at(model.Mars, 280)}
	got := CrossAspects(a, b, 2)
	want := []model.Aspect{
		{A: model.Sun, B: model.Lagna, Angle: 0, Orb: 1}, {A: model.Sun, B: model.Sun},
		{A: model.Sun, B: model.Mars, Angle: 90}, {A: model.Moon, B: model.Lagna, Angle: 90, Orb: 1},
		{A: model.Moon, B: model.Sun, Angle: 90}, {A: model.Moon, B: model.Mars, Angle: 180},
	}
	if len(got) != len(want) {
		t.Fatalf("got %+v", got)
	}
	for i := range want {
		if got[i] != want[i] {
			t.Errorf("%d: %+v, want %+v", i, got[i], want[i])
		}
	}
	if back := CrossAspects(b, a, 2); len(back) != len(got) {
		t.Error("swapping the charts changes the number of aspects")
	}
	if CrossAspects(nil, b, 2) == nil {
		t.Error("no aspects must be an empty list, not nil")
	}
}

func TestWheelAspectsLeaveOutLagna(t *testing.T) {
	c := mustBuild(t, 40, spread(nil)) // the Sun is on the lagna
	for _, a := range c.D1.Aspects {
		if a.A == model.Lagna || a.B == model.Lagna || a.A == a.B {
			t.Errorf("unexpected aspect %+v", a)
		}
	}
}
