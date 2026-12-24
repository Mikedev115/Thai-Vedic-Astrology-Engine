package engine

import (
	"sort"
	"time"
)

// Offset is a distance from UTC and the moment from which it holds.
type Offset struct {
	From    time.Time // UTC
	Seconds int       // east of UTC
}

// Offsets returns every offset of a timezone in time order, over all moments
// that Positions accepts. The first one starts a day before MinYear, because a
// birth in its first hours can lie in the year before in UTC.
func Offsets(timezone string) ([]Offset, error) {
	loc, err := location(timezone)
	if err != nil {
		return nil, err
	}
	t := time.Date(MinYear, 1, 0, 0, 0, 0, 0, time.UTC)
	last := time.Date(MaxYear+1, 1, 2, 0, 0, 0, 0, time.UTC)
	var out []Offset
	for t.Before(last) {
		local := t.In(loc)
		_, seconds := local.Zone()
		// Some changes are only of the name, or of what counts as summer time.
		if n := len(out); n == 0 || out[n-1].Seconds != seconds {
			out = append(out, Offset{t, seconds})
		}
		_, end := local.ZoneBounds()
		switch {
		case end.IsZero():
			return out, nil
		case end.After(t):
			t = end.UTC()
		default:
			// Where the last rule of a zone holds, ZoneBounds takes every year as
			// 365 days long. On 31 December of a leap year it gives the start of
			// that same day, for the whole day.
			t = nextChange(t, loc, seconds)
		}
	}
	return out, nil
}

// nextChange returns the moment within a day after t at which the offset is no
// longer seconds, or else t a day later.
func nextChange(t time.Time, loc *time.Location, seconds int) time.Time {
	const day = 24 * 60 * 60
	n := 1 + sort.Search(day-1, func(i int) bool {
		_, now := t.Add(time.Duration(i+1) * time.Second).In(loc).Zone()
		return now != seconds
	})
	return t.Add(time.Duration(n) * time.Second)
}
