package engine

import (
	"errors"
	"math"
	"testing"
	"time"

	"aetoxastro/internal/model"
)

// References from pyswisseph 2.10.3, houses_ex with SIDM_LAHIRI.
func TestLagna(t *testing.T) {
	at := func(y, mo, d, h, mi int) time.Time {
		return time.Date(y, time.Month(mo), d, h, mi, 0, 0, time.UTC)
	}
	rows := []struct {
		at             time.Time
		lat, lon, want float64
	}{
		{at(1700, 3, 5, 2, 20), 13.75, 100.5, 14.0672},
		{at(1782, 4, 20, 23, 54), 51.5, -0.12, 244.2573},
		{at(1905, 11, 3, 17, 45), -33.87, 151.21, 172.3780},
		{at(1941, 8, 24, 0, 0), 13.75, 100.5, 139.6562},
		{at(1969, 10, 2, 1, 42), 18.79, 98.98, 198.6875},
		{at(1980, 5, 15, 10, 30), 13.75, 100.5, 196.4228},
		{at(1980, 5, 15, 10, 30), 40.71, -74, 45.0178},
		{at(1980, 5, 15, 10, 30), 64.15, -21.94, 110.6669},
		{at(1980, 5, 15, 10, 30), 69.65, 18.96, 136.4015}, // inside the Arctic circle
		{at(1980, 5, 15, 10, 30), 0, 0, 95.1001},
		{at(2000, 1, 1, 12, 0), 13.75, 100.5, 90.6421},
		{at(2026, 12, 24, 6, 15), 13.75, 100.5, 356.3641},
		{at(2026, 12, 24, 6, 15), -33.87, 151.21, 32.1917},
		{at(2026, 12, 24, 6, 15), 64.15, -21.94, 197.9303},
		{at(2026, 12, 24, 6, 15), 69.65, 18.96, 208.8772},
		{at(2026, 12, 24, 6, 15), -54.8, -68.3, 218.4513},
		{at(2100, 7, 1, 21, 5), 51.5, -0.12, 269.9252},
		{at(2390, 2, 2, 2, 2), 13.75, 100.5, 322.3413},
	}
	for _, r := range rows {
		got, err := Lagna(r.at, r.lat, r.lon)
		if err != nil {
			t.Fatal(err)
		}
		d := signed(got - r.want)
		t.Logf("%s %6.2f %7.2f: %8.4f, off by %+.4f°", r.at.Format("2006-01-02"), r.lat, r.lon, got, d)
		if math.Abs(d) > 0.05 {
			t.Errorf("%s at %v, %v: %.4f, want %.4f", r.at, r.lat, r.lon, got, r.want)
		}
	}
}

// Over a day the lagna goes once round, always forward, without a gap.
func TestLagnaGoesRound(t *testing.T) {
	start := time.Date(2026, 3, 20, 0, 0, 0, 0, time.UTC)
	for _, lat := range []float64{-60, 0, 13.75, 60} {
		prev, _ := Lagna(start, lat, 100.5)
		total := 0.0
		for m := 1; m <= 1436; m++ {
			x, err := Lagna(start.Add(time.Duration(m)*time.Minute), lat, 100.5)
			if err != nil || x < 0 || x >= 360 {
				t.Fatalf("lat %v: %v, %v", lat, x, err)
			}
			d := signed(x - prev)
			if d <= 0 || d > 1.5 {
				t.Fatalf("lat %v minute %d: moved %.3f°", lat, m, d)
			}
			total += d
			prev = x
		}
		if math.Abs(total-360) > 1.5 {
			t.Errorf("lat %v: %.2f° in a sidereal day", lat, total)
		}
	}
}

func TestLagnaErrors(t *testing.T) {
	now := time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)
	for _, p := range [][2]float64{{90, 0}, {-89.5, 0}, {91, 0}, {0, 181}, {math.NaN(), 0}, {0, math.Inf(1)}} {
		if _, err := Lagna(now, p[0], p[1]); !errors.Is(err, ErrPlace) {
			t.Errorf("%v: error %v", p, err)
		}
	}
	if _, err := Lagna(now.AddDate(500, 0, 0), 0, 0); !errors.Is(err, ErrRange) {
		t.Errorf("far future: %v", err)
	}
	if _, err := Positions(time.Time{}); !errors.Is(err, ErrRange) {
		t.Errorf("zero time: %v", err)
	}
}

func TestPositionsOrder(t *testing.T) {
	p, err := Positions(time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC))
	if err != nil || len(p) != len(model.Planets) {
		t.Fatal(len(p), err)
	}
	for i, b := range model.Planets {
		if p[i].Body != b {
			t.Errorf("position %d is %s, want %s", i, p[i].Body, b)
		}
	}
}

func birth(y, mo, d, h, mi int, zone string) model.BirthData {
	return model.BirthData{Year: y, Month: mo, Day: d, Hour: h, Minute: mi, Lat: 13.75, Lon: 100.5, Timezone: zone}
}

func TestMoment(t *testing.T) {
	rows := []struct {
		b    model.BirthData
		want string
	}{
		{birth(2026, 1, 1, 6, 30, "Asia/Bangkok"), "2025-12-31T23:30:00Z"},
		{birth(2024, 2, 29, 0, 0, "Asia/Bangkok"), "2024-02-28T17:00:00Z"},
		{birth(1910, 6, 1, 12, 0, "Asia/Bangkok"), "1910-06-01T05:17:56Z"}, // mean time, +6:42:04
		{birth(1920, 3, 31, 23, 59, "Asia/Bangkok"), "1920-03-31T17:16:56Z"},
		{birth(1920, 4, 1, 0, 30, "Asia/Bangkok"), "1920-03-31T17:30:00Z"},
		{birth(2026, 7, 1, 12, 0, "America/New_York"), "2026-07-01T16:00:00Z"},
		{birth(2026, 11, 1, 1, 30, "America/New_York"), "2026-11-01T05:30:00Z"}, // twice; the first
		{birth(1600, 1, 1, 0, 0, "Asia/Bangkok"), "1599-12-31T17:17:56Z"},
	}
	for _, r := range rows {
		got, err := Moment(r.b)
		if err != nil {
			t.Errorf("%+v: %v", r.b, err)
			continue
		}
		if s := got.Format(time.RFC3339); s != r.want {
			t.Errorf("%+v: %s, want %s", r.b, s, r.want)
		}
		if _, err := Positions(got); err != nil {
			t.Error(err)
		}
	}
}

func TestMomentErrors(t *testing.T) {
	badPlace := birth(2000, 1, 1, 0, 0, "Asia/Bangkok")
	badPlace.Lat = 100.5
	noPlace := birth(2000, 1, 1, 0, 0, "Asia/Bangkok")
	noPlace.Lon = math.NaN()
	rows := []struct {
		b    model.BirthData
		want error
	}{
		{birth(2023, 2, 29, 0, 0, "Asia/Bangkok"), ErrDate},
		{birth(2023, 13, 1, 0, 0, "Asia/Bangkok"), ErrDate},
		{birth(2023, 1, 0, 0, 0, "Asia/Bangkok"), ErrDate},
		{birth(2023, 1, 1, 24, 0, "Asia/Bangkok"), ErrDate},
		{birth(2023, 1, 1, 0, 60, "Asia/Bangkok"), ErrDate},
		{birth(2023, 1, 1, -1, 0, "Asia/Bangkok"), ErrDate},
		{birth(2569, 1, 1, 0, 0, "Asia/Bangkok"), ErrRange}, // a Buddhist year by mistake
		{birth(2023, 1, 1, 0, 0, "Asia/Nowhere"), ErrTimezone},
		{birth(2023, 1, 1, 0, 0, ""), ErrTimezone},
		{birth(2023, 1, 1, 0, 0, "Local"), ErrTimezone},
		{birth(2026, 3, 8, 2, 30, "America/New_York"), ErrNoSuchTime},
		{birth(1920, 4, 1, 0, 5, "Asia/Bangkok"), ErrNoSuchTime},
		{badPlace, ErrPlace},
		{noPlace, ErrPlace},
	}
	for _, r := range rows {
		if _, err := Moment(r.b); !errors.Is(err, r.want) {
			t.Errorf("%+v: error %v, want %v", r.b, err, r.want)
		}
	}
}

// A birth abroad is the same instant, so it has the same planets as in Thailand.
func TestSameInstantSamePlanets(t *testing.T) {
	a, err := Moment(birth(1990, 7, 10, 20, 0, "Asia/Bangkok"))
	if err != nil {
		t.Fatal(err)
	}
	b, err := Moment(birth(1990, 7, 10, 9, 0, "America/New_York"))
	if err != nil {
		t.Fatal(err)
	}
	pa, pb := positions(t, a), positions(t, b)
	for i := range pa {
		if pa[i] != pb[i] {
			t.Errorf("%+v and %+v", pa[i], pb[i])
		}
	}
}
