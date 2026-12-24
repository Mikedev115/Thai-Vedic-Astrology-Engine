package scan

import (
	"context"
	"fmt"
	"math"
	"path/filepath"
	"runtime"
	"slices"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"aetoxastro/internal/engine"
	"aetoxastro/internal/model"
)

// The search works on whole minutes, counted from 1970 UTC. That is finer than
// the steps of the Suriyayat clock (108 and 123 seconds).
const day = 24 * 60

func timeOf(m int64) time.Time { return time.Unix(m*60, 0).UTC() }

// lastMinute is the last whole minute not after t.
func lastMinute(t time.Time) int64 {
	s := t.Unix()
	m := s / 60
	if s%60 < 0 {
		m--
	}
	return m
}

// firstMinute is the first whole minute not before t.
func firstMinute(t time.Time) int64 {
	m := lastMinute(t)
	if timeOf(m).Before(t) {
		m++
	}
	return m
}

// limits say how far a body can get in a given time, so that the search knows
// how far ahead it may jump without missing anything. Between two moments dt
// days apart the longitude changes by at most speed*dt + jump, and
// Position.Speed by at most turn*dt. See TestLimits.
type limits struct {
	speed float64 // arcminutes a day
	jump  float64 // arcminutes: rounding, the day boundary and the new year
	turn  float64 // degrees a day, per day; 0 for bodies that never turn
}

// Measured over 1600-2400 (docs/calculation-scan.md), with a margin on top.
var bodyLimits = map[model.Body]limits{
	model.Sun:     {64, 6, 0},
	model.Moon:    {900, 8, 0},
	model.Mars:    {54, 34, 0.55},
	model.Mercury: {125, 10, 1.0},
	model.Jupiter: {17, 6, 0.15},
	model.Venus:   {85, 26, 0.8},
	model.Saturn:  {9.5, 6, 0.08},
	model.Rahu:    {3.6, 3.5, 0},
	model.Ketu:    {32.5, 2, 0},
	model.Uranus:  {2.8, 5, 0.02},
}

// flip is a change of sign (from, to: 0-11) or of direction (1 retrograde, 0
// direct) between minute at-1 and minute at.
type flip struct {
	body     model.Body
	kind     model.EventKind
	at       int64
	from, to int
}

const (
	// signMerge and stationMerge (minutes) are the longest stay that still counts
	// as flutter. Both sit in a natural gap, measured over 1600-2400: flutter at a
	// sign boundary is undone within 1.38 days and the shortest real visit
	// (Mercury) lasts 1.56; the pauses of Mars at a station last up to 12.6 days
	// and the shortest real retrograde spell (Mercury) 19.5.
	signMerge    = 36 * 60
	stationMerge = 15 * day
	// lead is how far before the period the search starts, so that a run of flips
	// that began before the period is seen whole.
	lead = 30 * day
	// chunk is the work given to one goroutine at a time.
	chunk = 20 * day
)

// The first and last minute the engine accepts.
var (
	engineFirst = firstMinute(time.Date(engine.MinYear, 1, 1, 0, 0, 0, 0, time.UTC)) - day
	engineLast  = firstMinute(time.Date(engine.MaxYear+1, 1, 1, 0, 0, 0, 0, time.UTC)) + day - 1
)

// search returns the settled changes in the minutes from..to, both included.
func search(ctx context.Context, from, to int64, bodies []model.Body, progress func(float64)) ([]flip, error) {
	start := max(from-lead, engineFirst)
	end := min(to+max(signMerge, stationMerge), engineLast)
	n := int((end - start + chunk - 1) / chunk)
	parts := make([][]flip, n)
	err := parallel(ctx, n, func(ctx context.Context, i int) error {
		a := start + int64(i)*chunk
		var err error
		parts[i], err = walk(ctx, a, min(a+chunk, end), bodies)
		return err
	}, func(done int) { progress(float64(done) / float64(n)) })
	if err != nil {
		return nil, err
	}

	var out []flip
	raw := slices.Concat(parts...)
	for _, b := range bodies {
		var signs, stations []flip
		for _, f := range raw {
			switch {
			case f.body != b:
			case f.kind == model.Ingress:
				signs = append(signs, f)
			default:
				stations = append(stations, f)
			}
		}
		out = append(out, settle(signs, signMerge)...)
		out = append(out, settle(stations, stationMerge)...)
	}
	out = slices.DeleteFunc(out, func(f flip) bool { return f.at < from || f.at > to })
	sortFlips(out)
	return out, nil
}

// settle joins flips that follow one another within the given time. If the body
// ends where it began nothing happened; otherwise there was one change, at the
// last flip, after which the body stays.
func settle(raw []flip, within int64) []flip {
	var out []flip
	for i := 0; i < len(raw); {
		last := i
		for last+1 < len(raw) && raw[last+1].at-raw[last].at <= within {
			last++
		}
		f := raw[last]
		f.from = raw[i].from
		if f.from != f.to {
			out = append(out, f)
		}
		i = last + 1
	}
	return out
}

// nextTick returns the first minute after m at which the mean Sun (มัธยมพระอาทิตย์)
// can change by its next arcminute. Every body but the Moon and Ketu is computed
// from the mean Sun and the year alone, so none of them moves before it. The
// steps are those of the engine: 800 kammatchaphon to the day of UTC+6:42 and
// 292207 to the year, divided by 24350, 811 and 14 (docs/calculation-engine.md).
func nextTick(m int64) int64 {
	const (
		clock     = 6*60 + 42         // minutes ahead of UTC
		horakhun0 = 2440588 - 1954167 // of 1 January 1970
	)
	local := m + clock
	d := local / day
	if local%day < 0 {
		d--
	}
	total := 800*(d+horakhun0-1) - 373 + (local-d*day)*800/day
	inYear := total % 292207
	inSign := inYear % 24350
	inDegree := inSign % 811
	next := total + min(14-inDegree%14, 811-inDegree, 24350-inSign, 292207-inYear)
	// The minute at which the count reaches next, rounded up.
	return ((next+373)*day+799)/800 - (horakhun0-1)*day - clock
}

// walk returns every flip in the minutes a+1..b, however short.
func walk(ctx context.Context, a, b int64, bodies []model.Body) ([]flip, error) {
	type state struct {
		sign, retro int
	}
	index := make([]int, len(bodies))
	for i, body := range bodies {
		index[i] = slices.Index(model.Planets, body)
	}
	before := make([]state, len(bodies))
	var out []flip
	for m, count := a, 0; ; count++ {
		if count%64 == 0 && ctx.Err() != nil {
			return nil, ctx.Err()
		}
		pos, err := engine.Positions(timeOf(m))
		if err != nil {
			return nil, err
		}
		safe := float64(b - m) // minutes in which nothing can happen
		tick := nextTick(m)
		for i, body := range bodies {
			p, lim := pos[index[i]], bodyLimits[body]
			arc := int(math.Round(p.Longitude * 60))
			now := state{sign: arc / 1800}
			if p.Retrograde {
				now.retro = 1
			}
			if m > a && now.sign != before[i].sign {
				out = append(out, flip{body, model.Ingress, m, before[i].sign, now.sign})
			}
			gap := float64(min(arc%1800+1, 1800-arc%1800)) // to the next or previous sign
			still := (gap - lim.jump) / lim.speed * day
			if body != model.Moon && body != model.Ketu {
				still = max(still, float64(tick-m))
			}
			safe = min(safe, still)
			if lim.turn > 0 {
				if m > a && now.retro != before[i].retro {
					kind := model.Direct
					if p.Retrograde {
						kind = model.Retrograde
					}
					out = append(out, flip{body, kind, m, before[i].retro, now.retro})
				}
				safe = min(safe, math.Abs(p.Speed)/lim.turn*day)
			}
			before[i] = now
		}
		if m == b {
			return out, nil
		}
		m += max(1, int64(safe))
	}
}

// parallel runs work for 0..n-1 on all processors and calls done, on the calling
// goroutine, with the number finished so far. It returns after every worker has
// stopped, with the first error or the error of ctx.
func parallel(ctx context.Context, n int, work func(context.Context, int) error, done func(int)) error {
	inner, cancel := context.WithCancel(ctx)
	var wg sync.WaitGroup
	defer wg.Wait()
	defer cancel()
	results := make(chan error, n)
	var next atomic.Int64
	for range min(n, runtime.GOMAXPROCS(0)) {
		wg.Go(func() {
			for i := int(next.Add(1)) - 1; i < n; i = int(next.Add(1)) - 1 {
				if err := inner.Err(); err != nil {
					results <- err
					return
				}
				results <- guarded(inner, i, work)
			}
		})
	}
	for k := 1; k <= n; k++ {
		if err := <-results; err != nil {
			if ctx.Err() != nil {
				return ctx.Err()
			}
			return err
		}
		done(k)
	}
	return ctx.Err()
}

// PanicError is a panic of a worker. Nothing else could catch it, and it would
// end the program.
type PanicError struct {
	Value any
	Where string // function, file and line
}

func (e *PanicError) Error() string { return fmt.Sprintf("scan: panic: %v at %s", e.Value, e.Where) }

func guarded(ctx context.Context, i int, work func(context.Context, int) error) (err error) {
	defer func() {
		if r := recover(); r != nil {
			err = &PanicError{r, panicSite()}
		}
	}()
	return work(ctx, i)
}

// panicSite is the place in this program's own code where the panic began.
func panicSite() string {
	var pc [32]uintptr
	frames := runtime.CallersFrames(pc[:runtime.Callers(3, pc[:])])
	for {
		f, more := frames.Next()
		if f.Function != "" && !strings.HasPrefix(f.Function, "runtime.") {
			return fmt.Sprintf("%s %s:%d", f.Function, filepath.Base(f.File), f.Line)
		}
		if !more {
			return "an unknown place"
		}
	}
}
