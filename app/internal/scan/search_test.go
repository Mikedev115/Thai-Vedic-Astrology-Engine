package scan

import (
	"context"
	"errors"
	"math"
	"slices"
	"strings"
	"sync"
	"testing"
	"time"

	"aetoxastro/internal/engine"
	"aetoxastro/internal/model"
)

// minutes holds the ten bodies at every minute of one period.
type minutes struct {
	from  int64
	arc   [][10]int32   // whole arcminutes
	speed [][10]float32 // degrees a day
}

func everyMinute(from time.Time, days int) *minutes {
	n := days*day + 1
	s := &minutes{firstMinute(from), make([][10]int32, n), make([][10]float32, n)}
	err := parallel(context.Background(), days+1, func(_ context.Context, d int) error {
		for i := d * day; i < min((d+1)*day, n); i++ {
			pos, err := engine.Positions(timeOf(s.from + int64(i)))
			if err != nil {
				return err
			}
			for k, p := range pos {
				s.arc[i][k] = int32(math.Round(p.Longitude * 60))
				s.speed[i][k] = float32(p.Speed)
			}
		}
		return nil
	}, func(int) {})
	if err != nil {
		panic(err)
	}
	return s
}

// The years for the slow comparison. In 1931 Mars turns direct, retrograde and
// direct again within four days; both periods hold a Suriyayat new year.
var slowYears = sync.OnceValue(func() []*minutes {
	return []*minutes{
		everyMinute(time.Date(1930, 12, 1, 0, 0, 0, 0, time.UTC), 400),
		everyMinute(time.Date(2023, 6, 1, 0, 0, 0, 0, time.UTC), 730),
	}
})

func (s *minutes) state(i, body int, stations bool) int {
	if !stations {
		return int(s.arc[i][body] / 1800)
	}
	if s.speed[i][body] < 0 {
		return 1
	}
	return 0
}

func kindOf(stations bool, to int) model.EventKind {
	switch {
	case !stations:
		return model.Ingress
	case to == 1:
		return model.Retrograde
	}
	return model.Direct
}

// The search must find the same flips as looking at every minute, and the same
// settled events as a plain reading of the rule: a body has changed once it
// keeps a state longer than the merge time.
func TestAgainstEveryMinute(t *testing.T) {
	const margin = 40 * day // room for runs that cross the ends of the sample
	total := 0
	for _, s := range slowYears() {
		end := s.from + int64(len(s.arc)) - 1
		var flips, settled []flip
		for k, body := range model.Planets {
			for _, stations := range []bool{false, true} {
				within := signMerge
				if stations {
					within = stationMerge
				}
				start, last := 0, -1 // of the current run; the last settled state
				for i := 1; i <= len(s.arc); i++ {
					if i < len(s.arc) && s.state(i, k, stations) == s.state(i-1, k, stations) {
						continue
					}
					was := s.state(i-1, k, stations)
					if i-start > within {
						if last >= 0 && last != was {
							settled = append(settled, flip{body, kindOf(stations, was), s.from + int64(start), last, was})
						}
						last = was
					}
					if i < len(s.arc) {
						to := s.state(i, k, stations)
						flips = append(flips, flip{body, kindOf(stations, to), s.from + int64(i), was, to})
					}
					start = i
				}
			}
		}
		sortFlips(flips)
		sortFlips(settled)

		got, err := walk(context.Background(), s.from, end, model.Planets)
		if err != nil {
			t.Fatal(err)
		}
		sortFlips(got)
		if !slices.Equal(got, flips) {
			t.Errorf("from %v: walk found %d flips, every minute %d", timeOf(s.from), len(got), len(flips))
		}

		from, to := s.from+margin, end-margin
		settled = slices.DeleteFunc(settled, func(f flip) bool { return f.at < from || f.at > to })
		got, err = search(context.Background(), from, to, model.Planets, func(float64) {})
		if err != nil {
			t.Fatal(err)
		}
		if !slices.Equal(got, settled) {
			t.Errorf("from %v: search\n%v\nevery minute\n%v", timeOf(from), got, settled)
		}
		total += len(flips) - len(settled)
	}
	if total == 0 {
		t.Error("the sample has no flutter, so it proves nothing")
	}
}

// The jumps of walk are safe only if no body ever breaks its limits. y - min(y)
// is the farthest a body got ahead of its top speed since any earlier minute.
func TestLimits(t *testing.T) {
	for _, s := range slowYears() {
		for k, body := range model.Planets {
			lim := bodyLimits[body]
			var moved, low, high, jump, turn float64
			for i := 1; i < len(s.arc); i++ {
				step := math.Mod(float64(s.arc[i][k]-s.arc[i-1][k])+3*10800, 21600) - 10800
				moved += step
				allowed := lim.speed * float64(i) / day
				low = min(low, moved-allowed)
				high = max(high, moved+allowed)
				jump = max(jump, moved-allowed-low, high-moved-allowed)
				if i%day == 0 {
					turn = max(turn, math.Abs(float64(s.speed[i][k]-s.speed[i-day][k])))
				}
				if lim.turn == 0 && (s.speed[i][k] < 0) != (s.speed[0][k] < 0) {
					t.Fatalf("%s turned at %v", body, timeOf(s.from+int64(i)))
				}
			}
			if jump > lim.jump {
				t.Errorf("%s jumped %.2f', limit %v'", body, jump, lim.jump)
			}
			if lim.turn > 0 && turn > lim.turn {
				t.Errorf("%s changed speed by %.4f in a day, limit %v", body, turn, lim.turn)
			}
		}
	}
}

// Between two ticks of the mean Sun no body but the Moon and Ketu moves.
func TestNextTick(t *testing.T) {
	for _, s := range slowYears() {
		moved := 0
		for i := 0; i < len(s.arc)-1; {
			next := int(nextTick(s.from+int64(i)) - s.from)
			if next <= i || next > i+26 {
				t.Fatalf("tick after %v is %v", timeOf(s.from+int64(i)), timeOf(s.from+int64(next)))
			}
			for j := i + 1; j < min(next, len(s.arc)); j++ {
				for k, body := range model.Planets {
					if body != model.Moon && body != model.Ketu && s.arc[j][k] != s.arc[i][k] {
						t.Fatalf("%s moved at %v, before the tick", body, timeOf(s.from+int64(j)))
					}
				}
			}
			if next < len(s.arc) && s.arc[next][0] != s.arc[i][0] {
				moved++
			}
			i = next
		}
		if moved < 20000 {
			t.Errorf("the Sun moved at %d ticks only", moved)
		}
	}
}

func TestSettle(t *testing.T) {
	f := func(at int64, from, to int) flip { return flip{model.Mars, model.Ingress, at, from, to} }
	for _, c := range []struct {
		name string
		in   []flip
		want []flip
	}{
		{"nothing", nil, nil},
		{"one", []flip{f(5, 0, 1)}, []flip{f(5, 0, 1)}},
		{"flutter, last crossing counts", []flip{f(5, 11, 0), f(20, 0, 11), f(90, 11, 0)}, []flip{f(90, 11, 0)}},
		{"undone", []flip{f(5, 0, 1), f(105, 1, 0)}, nil},
		{"back later is real", []flip{f(5, 0, 1), f(106, 1, 0)}, []flip{f(5, 0, 1), f(106, 1, 0)}},
		{"undone, then real", []flip{f(5, 0, 1), f(9, 1, 0), f(500, 0, 1)}, []flip{f(500, 0, 1)}},
	} {
		if got := settle(c.in, 100); !slices.Equal(got, c.want) {
			t.Errorf("%s: got %v, want %v", c.name, got, c.want)
		}
	}
}

func TestMinutes(t *testing.T) {
	for _, base := range []time.Time{time.Date(1650, 3, 4, 5, 6, 0, 0, time.UTC), time.Date(2026, 3, 4, 5, 6, 0, 0, time.UTC)} {
		m := base.Unix() / 60
		for _, c := range []struct {
			t           time.Time
			first, last int64
		}{
			{base, m, m},
			{base.Add(time.Nanosecond), m + 1, m},
			{base.Add(59 * time.Second), m + 1, m},
			{base.Add(-time.Nanosecond), m, m - 1},
		} {
			if a, b := firstMinute(c.t), lastMinute(c.t); a != c.first || b != c.last {
				t.Errorf("%v: %d %d, want %d %d", c.t, a, b, c.first, c.last)
			}
		}
	}
}

// A panic in a worker becomes an error of the scan instead of the end of the app.
func TestWorkerPanics(t *testing.T) {
	for _, bad := range []int{0, 7, 99} {
		err := parallel(context.Background(), 100, func(_ context.Context, i int) error {
			if i == bad {
				var none []int
				_ = none[i]
			}
			return nil
		}, func(int) {})
		var p *PanicError
		if !errors.As(err, &p) || !strings.Contains(p.Where, "TestWorkerPanics") || !strings.Contains(p.Where, "search_test.go:") {
			t.Errorf("worker %d: %v", bad, err)
		}
	}
}
