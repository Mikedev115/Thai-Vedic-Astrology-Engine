package scan

import (
	"slices"
	"testing"
	"time"

	"aetoxastro/internal/model"
)

// The periods of "ดาวโคจรวิปริต" in MyHora's Suriyayat calendar of 2569,
// https://myhora.com/calendar/astro-suriyayas-info.aspx?year=2569
func TestPacesAgreeWithMyHora(t *testing.T) {
	rows := []struct {
		body     model.Body
		pace     model.Pace
		from, to time.Time
	}{
		{model.Venus, model.PaceFast, date(2025, 11, 12), date(2026, 3, 2)},
		{model.Jupiter, model.PaceBack, date(2025, 11, 8), date(2026, 3, 19)},
		{model.Uranus, model.PaceBack, date(2025, 9, 29), date(2026, 1, 29)},
		{model.Mercury, model.PaceFast, date(2026, 1, 12), date(2026, 1, 28)},
		{model.Mercury, model.PaceSlow, date(2026, 2, 12), date(2026, 2, 19)},
		{model.Mercury, model.PaceBack, date(2026, 2, 20), date(2026, 3, 11)},
		{model.Mercury, model.PaceSlow, date(2026, 3, 12), date(2026, 3, 19)},
		{model.Mercury, model.PaceFast, date(2026, 4, 14), date(2026, 5, 20)},
		{model.Mercury, model.PaceSlow, date(2026, 6, 9), date(2026, 6, 17)},
		{model.Mercury, model.PaceBack, date(2026, 6, 18), date(2026, 7, 7)},
		{model.Mercury, model.PaceSlow, date(2026, 7, 8), date(2026, 7, 14)},
		{model.Mercury, model.PaceFast, date(2026, 7, 31), date(2026, 8, 29)},
		{model.Mercury, model.PaceSlow, date(2026, 10, 4), date(2026, 10, 11)},
		{model.Mercury, model.PaceBack, date(2026, 10, 12), date(2026, 10, 31)},
		{model.Mercury, model.PaceSlow, date(2026, 11, 1), date(2026, 11, 8)},
		{model.Venus, model.PaceSlow, date(2026, 9, 22), date(2026, 10, 12)},
		{model.Venus, model.PaceBack, date(2026, 10, 13), date(2026, 11, 24)},
		{model.Venus, model.PaceSlow, date(2026, 11, 25), date(2026, 12, 14)},
		{model.Mars, model.PaceFast, date(2025, 10, 8), date(2026, 8, 4)},
		{model.Mars, model.PaceSlow, date(2026, 12, 6), date(2026, 12, 30)},
		{model.Mars, model.PaceBack, date(2026, 12, 31), date(2027, 4, 16)},
		{model.Jupiter, model.PaceSlow, date(2026, 3, 20), date(2026, 4, 5)},
		{model.Jupiter, model.PaceFast, date(2026, 6, 17), date(2026, 9, 18)},
		{model.Jupiter, model.PaceSlow, date(2026, 11, 25), date(2026, 12, 10)},
		{model.Jupiter, model.PaceBack, date(2026, 12, 11), date(2027, 4, 21)},
		{model.Saturn, model.PaceFast, date(2026, 1, 29), date(2026, 5, 12)},
		{model.Saturn, model.PaceSlow, date(2026, 7, 11), date(2026, 7, 26)},
		{model.Saturn, model.PaceBack, date(2026, 7, 27), date(2026, 11, 29)},
		{model.Saturn, model.PaceSlow, date(2026, 11, 30), date(2026, 12, 16)},
		{model.Uranus, model.PaceBack, date(2026, 9, 23), date(2027, 2, 8)},
	}
	paces, err := Paces(date(2026, 1, 1).Add(17*time.Hour), 365) // 24:00 in Bangkok
	if err != nil {
		t.Fatal(err)
	}
	// The table has its days to itself; in the rest of the year a planet is usual.
	for body, least := range map[model.Body]float64{
		model.Mercury: 0.77, model.Venus: 0.90, model.Mars: 0.92, model.Jupiter: 0.93, model.Saturn: 0.95, model.Uranus: 0.95,
	} {
		same := 0
		for i, p := range paces {
			day, want := date(2026, 1, 1).AddDate(0, 0, i), model.PaceUsual
			for _, r := range rows {
				if r.body == body && !day.Before(r.from) && !day.After(r.to) {
					want = r.pace
				}
			}
			if p[slices.Index(model.Planets, body)] == want {
				same++
			}
		}
		share := float64(same) / float64(len(paces))
		t.Logf("%s: %.1f%% of the days", body, share*100)
		if share < least {
			t.Errorf("%s agrees on %.0f%% of the days, want %.0f%%", body, share*100, least*100)
		}
	}
}

func TestPacesOfTheOthers(t *testing.T) {
	for _, from := range []time.Time{date(1590, 1, 1), date(2026, 1, 1), date(2400, 12, 1)} {
		paces, err := Paces(from, 400)
		if err != nil || len(paces) != 400 {
			t.Fatalf("%s: %d days, %v", from, len(paces), err)
		}
		for i, p := range paces {
			for k, b := range model.Planets {
				switch b {
				case model.Sun, model.Moon:
					if p[k] != model.PaceUsual {
						t.Fatalf("%s day %d: %s is %s", from, i, b, p[k])
					}
				case model.Rahu, model.Ketu:
					if p[k] != model.PaceBack {
						t.Fatalf("%s day %d: %s is %s", from, i, b, p[k])
					}
				case model.Uranus:
					if p[k] != model.PaceUsual && p[k] != model.PaceBack {
						t.Fatalf("%s day %d: %s is %s", from, i, b, p[k])
					}
				}
			}
		}
	}
}
