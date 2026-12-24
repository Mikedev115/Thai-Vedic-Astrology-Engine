package chart

import (
	"math"
	"time"

	"aetoxastro/internal/model"
)

// Vimshottari dasha (BPHS ch. 46): 120 years shared by nine lords, starting with
// the lord of the Moon's nakshatra. The part of that nakshatra the Moon has
// already crossed is the part of the first period spent before birth.
var dashaLords = [9]struct {
	body  model.Body
	years int64
}{
	{model.Ketu, 7}, {model.Venus, 20}, {model.Sun, 6}, {model.Moon, 10}, {model.Mars, 7},
	{model.Rahu, 18}, {model.Jupiter, 16}, {model.Saturn, 19}, {model.Mercury, 17},
}

// dashaYear is the tropical year of 365.2422 days, as in the old app. It divides
// by 120 without a remainder, so every boundary below is an exact integer.
const dashaYear = 31_556_926_080_000_000 * time.Nanosecond

const dashaSpanYears = 120

// vimshottari lists the main periods with their sub-periods. The first starts at
// birth, and the list goes on until it covers 120 calendar years from birth.
func vimshottari(moon point, birth time.Time) []model.Dasha {
	first := (moon.nakshatra() - 1) % 9
	gone := (float64(moon.nav%4)*10/3 + moon.off) / (40.0 / 3)
	total := time.Duration(dashaLords[first].years) * dashaYear
	start := -time.Duration(math.Round(gone * float64(total))) // relative to birth
	until := birth.AddDate(dashaSpanYears, 0, 0)

	out := []model.Dasha{}
	for i := first; ; i++ {
		lord := dashaLords[i%9]
		end := start + time.Duration(lord.years)*dashaYear
		if end > 0 {
			out = append(out, model.Dasha{
				Lord:  lord.body,
				Start: birth.Add(max(start, 0)),
				End:   birth.Add(end),
				Sub:   antardashas(i%9, start, birth),
			})
		}
		if !birth.Add(end).Before(until) {
			return out
		}
		start = end
	}
}

// antardashas splits one main period in the same order, beginning with its own
// lord. Periods that ended before birth are left out.
func antardashas(lord int, start time.Duration, birth time.Time) []model.Dasha {
	unit := dashaYear / dashaSpanYears * time.Duration(dashaLords[lord].years)
	out := []model.Dasha{}
	for j := range dashaLords {
		sub := dashaLords[(lord+j)%9]
		end := start + unit*time.Duration(sub.years)
		if end > 0 {
			out = append(out, model.Dasha{
				Lord:  sub.body,
				Start: birth.Add(max(start, 0)),
				End:   birth.Add(end),
				Sub:   []model.Dasha{},
			})
		}
		start = end
	}
	return out
}

// DashaAt finds the main and sub-period running at t. A period includes its
// start and excludes its end. ok is false when t is outside the list.
func DashaAt(d []model.Dasha, t time.Time) (maha, antar model.Dasha, ok bool) {
	maha, ok = periodAt(d, t)
	if !ok {
		return model.Dasha{}, model.Dasha{}, false
	}
	antar, ok = periodAt(maha.Sub, t)
	if !ok {
		return model.Dasha{}, model.Dasha{}, false
	}
	return maha, antar, true
}

func periodAt(d []model.Dasha, t time.Time) (model.Dasha, bool) {
	for _, p := range d {
		if !t.Before(p.Start) && t.Before(p.End) {
			return p, true
		}
	}
	return model.Dasha{}, false
}
