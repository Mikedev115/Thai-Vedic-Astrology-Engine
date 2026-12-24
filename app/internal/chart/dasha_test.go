package chart

import (
	"testing"
	"time"

	"aetoxastro/internal/model"
)

// Bugs: the list stopped short of 120 years from birth, and boundaries were
// rounded separately.
func TestDashaIsContiguous(t *testing.T) {
	birth := testMoment
	for i := range 3600 {
		moon := locate(float64(i) / 10)
		list := vimshottari(moon, birth)
		if !list[0].Start.Equal(birth) {
			t.Fatalf("moon %v: starts at %v", moon.lon, list[0].Start)
		}
		if end := list[len(list)-1].End; end.Before(birth.AddDate(120, 0, 0)) {
			t.Fatalf("moon %v: ends at %v", moon.lon, end)
		}
		if list[0].Lord != dashaLords[(moon.nakshatra()-1)%9].body {
			t.Fatalf("moon %v: first lord %s", moon.lon, list[0].Lord)
		}
		for k, m := range list {
			if !m.Start.Before(m.End) || k > 0 && !m.Start.Equal(list[k-1].End) {
				t.Fatalf("moon %v: gap before period %d", moon.lon, k)
			}
			if !m.Sub[0].Start.Equal(m.Start) || !m.Sub[len(m.Sub)-1].End.Equal(m.End) {
				t.Fatalf("moon %v: sub-periods of %d do not fill it", moon.lon, k)
			}
			if k > 0 && (len(m.Sub) != 9 || m.Sub[0].Lord != m.Lord) {
				t.Fatalf("moon %v: period %d has %d sub-periods from %s", moon.lon, k, len(m.Sub), m.Sub[0].Lord)
			}
			for j, s := range m.Sub {
				if !s.Start.Before(s.End) || j > 0 && !s.Start.Equal(m.Sub[j-1].End) || s.Sub == nil || len(s.Sub) != 0 {
					t.Fatalf("moon %v: bad sub-period %d of %d", moon.lon, j, k)
				}
			}
		}
	}
}

func TestDashaKnownValues(t *testing.T) {
	// 0° Aries: all of Ketu's 7 years remain. 6°40': half of them.
	full := vimshottari(locate(0), testMoment)
	if got := full[0].End.Sub(testMoment); full[0].Lord != model.Ketu || got != 7*dashaYear {
		t.Errorf("Ketu lasts %v", got)
	}
	if full[1].Lord != model.Venus || full[1].End.Sub(full[1].Start) != 20*dashaYear {
		t.Errorf("second period %s", full[1].Lord)
	}
	// Venus-Venus is 20*20/120 years.
	if s := full[1].Sub[0]; s.Lord != model.Venus || s.End.Sub(s.Start) != dashaYear/120*400 {
		t.Errorf("Venus-Venus lasts %v", s.End.Sub(s.Start))
	}
	half := vimshottari(locate(20.0/3), testMoment)
	if d := half[0].End.Sub(testMoment) - 7*dashaYear/2; d.Abs() > time.Millisecond {
		t.Errorf("half of Ketu is off by %v", d)
	}
	// Exactly on the nakshatra boundary the next lord starts whole.
	if b := vimshottari(locate(40.0/3), testMoment); b[0].Lord != model.Venus || b[0].End.Sub(testMoment) != 20*dashaYear {
		t.Errorf("at 13°20' the first period is %s to %v", b[0].Lord, b[0].End)
	}
}

func TestDashaAt(t *testing.T) {
	list := vimshottari(locate(100), testMoment)
	last := list[len(list)-1]
	for _, c := range []struct {
		t    time.Time
		ok   bool
		maha model.Dasha
	}{
		{testMoment, true, list[0]},
		{testMoment.Add(-1), false, model.Dasha{}},
		{list[1].Start, true, list[1]},
		{list[1].Start.Add(-1), true, list[0]},
		{last.End.Add(-1), true, last},
		{last.End, false, model.Dasha{}},
	} {
		m, a, ok := DashaAt(list, c.t)
		if ok != c.ok || m.Lord != c.maha.Lord || !m.Start.Equal(c.maha.Start) {
			t.Errorf("%v: %s %v", c.t, m.Lord, ok)
		}
		if ok && (c.t.Before(a.Start) || !c.t.Before(a.End)) {
			t.Errorf("%v: wrong sub-period %s", c.t, a.Lord)
		}
	}
	if _, _, ok := DashaAt(nil, testMoment); ok {
		t.Error("an empty list has no period")
	}
}
