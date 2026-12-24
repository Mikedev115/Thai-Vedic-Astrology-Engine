package taksa

import (
	"errors"
	"math"
	"testing"
	"time"
)

// Published times: timeanddate.com/sun/thailand/bangkok and /chiang-mai, 2025.
func TestSunTimesThailand(t *testing.T) {
	type day struct {
		m         time.Month
		d         int
		rise, set string
	}
	places := []struct {
		name     string
		lat, lon float64
		days     []day
	}{
		{"Bangkok", 13.7563, 100.5018, []day{
			{3, 1, "06:34", "18:26"}, {3, 20, "06:22", "18:28"},
			{6, 1, "05:49", "18:42"}, {6, 21, "05:51", "18:47"},
			{12, 1, "06:25", "17:48"}, {12, 21, "06:36", "17:55"},
		}},
		{"Chiang Mai", 18.7883, 98.9853, []day{
			{3, 1, "06:43", "18:29"}, {3, 20, "06:28", "18:34"},
			{6, 1, "05:46", "18:57"}, {6, 21, "05:48", "19:03"},
			{12, 1, "06:40", "17:45"}, {12, 21, "06:52", "17:52"},
		}},
	}
	check := func(what string, got time.Time, err error, date time.Time, clock string) {
		t.Helper()
		if err != nil {
			t.Errorf("%s: %v", what, err)
			return
		}
		c, _ := time.Parse("15:04", clock)
		want := time.Date(date.Year(), date.Month(), date.Day(), c.Hour(), c.Minute(), 0, 0, bangkok)
		if diff := got.Sub(want).Minutes(); math.Abs(diff) > 2 {
			t.Errorf("%s %s = %s, want %s", what, date.Format("2006-01-02"), got.Format("15:04:05"), clock)
		}
	}
	for _, p := range places {
		for _, d := range p.days {
			date := at(2025, d.m, d.d, 0, 0)
			rise, err := Sunrise(date, p.lat, p.lon)
			check(p.name+" sunrise", rise, err, date, d.rise)
			set, err := Sunset(date, p.lat, p.lon)
			check(p.name+" sunset", set, err, date, d.set)
		}
	}
}

func TestSunEventStaysOnLocalDate(t *testing.T) {
	// The time of day in the input must not matter, and the result must fall on
	// the local date even in a zone far from the longitude (Kiritimati, UTC+14).
	early, _ := Sunrise(at(2025, 6, 1, 0, 1), 13.7563, 100.5018)
	late, _ := Sunrise(at(2025, 6, 1, 23, 59), 13.7563, 100.5018)
	if !early.Equal(late) {
		t.Errorf("sunrise moved with the clock: %v %v", early, late)
	}
	zone := time.FixedZone("LINT", 14*3600)
	date := time.Date(2025, 3, 20, 9, 0, 0, 0, zone)
	rise, err := Sunrise(date, 1.87, -157.4)
	if err != nil || rise.Day() != 20 || rise.Hour() != 6 {
		t.Errorf("Kiritimati sunrise = %v, %v", rise, err)
	}
	set, err := Sunset(date, 1.87, -157.4)
	if err != nil || set.Day() != 20 || set.Hour() != 18 {
		t.Errorf("Kiritimati sunset = %v, %v", set, err)
	}
}

func TestNoSunEvent(t *testing.T) {
	for _, tt := range []struct {
		m   time.Month
		lat float64
	}{{6, 78}, {12, 78}, {6, -78}, {6, 90}} {
		if _, err := Sunrise(at(2025, tt.m, 21, 12, 0), tt.lat, 15); !errors.Is(err, ErrNoSunEvent) {
			t.Errorf("month %d latitude %v: got %v", tt.m, tt.lat, err)
		}
	}
	for _, c := range [][2]float64{{91, 0}, {0, 181}, {math.NaN(), 0}} {
		if _, err := Sunset(at(2025, 1, 1, 12, 0), c[0], c[1]); err == nil || errors.Is(err, ErrNoSunEvent) {
			t.Errorf("coordinates %v: got %v", c, err)
		}
	}
}
