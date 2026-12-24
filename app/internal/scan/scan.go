// Package scan finds the moments when transiting bodies enter another sign or
// turn retrograde or direct, and reads the transit chart of any moment against a
// natal chart. Method, step sizes and accuracy: docs/calculation-scan.md.
package scan

import (
	"cmp"
	"context"
	"errors"
	"fmt"
	"slices"
	"time"

	"aetoxastro/internal/chart"
	"aetoxastro/internal/engine"
	"aetoxastro/internal/model"
	"aetoxastro/internal/reading"
)

// MaxYears is the longest period one scan accepts.
const MaxYears = 120

// Errors returned, wrapped with details, so that callers can translate them. A
// period outside the engine's years gives engine.ErrRange, and a bad natal birth
// gives the errors of engine.Moment.
var (
	ErrOrder     = errors.New("the end of the period must be after its start")
	ErrTooLong   = errors.New("the period is too long")
	ErrNoBodies  = errors.New("no body to scan")
	ErrBody      = errors.New("this body cannot be scanned")
	ErrDuplicate = errors.New("the same body is given twice")
	ErrNatal     = errors.New("the natal chart is not complete")
)

// Transit is the sky of one moment read from a natal chart.
type Transit struct {
	Moment     time.Time         `json:"moment"`     // UTC
	LagnaSign  int               `json:"lagnaSign"`  // the natal one, where houses start
	Placements []model.Placement `json:"placements"` // model.Planets order, no transit lagna
	Aspects    []model.Aspect    `json:"aspects"`    // A transiting, B natal (natal lagna included)
}

// At reads the transits of one moment. Houses and lordships are counted from the
// natal lagna.
func At(natal model.Chart, t time.Time) (Transit, error) {
	if s := natal.D1.LagnaSign; s < 1 || s > 12 || len(natal.D1.Placements) == 0 {
		return Transit{}, ErrNatal
	}
	pos, err := engine.Positions(t)
	if err != nil {
		return Transit{}, err
	}
	// Build needs a lagna, but no transit lagna is shown: 0 stands in, its
	// placement is cut off and HousesFrom counts again from the natal one.
	sky, err := chart.Build(model.BirthData{}, t, 0, pos)
	if err != nil {
		return Transit{}, err
	}
	p := chart.HousesFrom(natal.D1.LagnaSign, sky.D1.Placements[1:])
	return Transit{
		Moment:     t.UTC(),
		LagnaSign:  natal.D1.LagnaSign,
		Placements: p,
		Aspects:    chart.CrossAspects(p, natal.D1.Placements, 0),
	}, nil
}

// Run finds every sign ingress and every station of the chosen bodies from
// req.From to req.To, both included, in time order. progress may be nil; it is
// called from the calling goroutine with rising values and ends at 1. When ctx
// is cancelled Run stops and returns ctx.Err().
func Run(ctx context.Context, req model.ScanRequest, progress func(done float64)) (model.ScanResult, error) {
	if err := check(req); err != nil {
		return model.ScanResult{}, err
	}
	if err := ctx.Err(); err != nil {
		return model.ScanResult{}, err
	}
	natal, err := reading.Of(req.Natal)
	if err != nil {
		return model.ScanResult{}, err
	}
	if progress == nil {
		progress = func(float64) {}
	}
	progress(0)

	const searchShare = 0.8 // of the progress bar; the rest reads the charts
	from, to := firstMinute(req.From), lastMinute(req.To)
	flips, err := search(ctx, from, to, req.Bodies, func(f float64) { progress(f * searchShare) })
	if err != nil {
		return model.ScanResult{}, err
	}
	events := make([]model.TransitEvent, len(flips))
	err = parallel(ctx, len(flips), func(_ context.Context, i int) error {
		e, err := flips[i].event(natal)
		events[i] = e
		return err
	}, func(n int) {
		if n < len(flips) {
			progress(searchShare + (1-searchShare)*float64(n)/float64(len(flips)))
		}
	})
	if err != nil {
		return model.ScanResult{}, err
	}
	progress(1)
	return model.ScanResult{Request: req, Natal: natal, Events: events}, nil
}

func check(req model.ScanRequest) error {
	if len(req.Bodies) == 0 {
		return ErrNoBodies
	}
	for i, b := range req.Bodies {
		if !slices.Contains(model.Planets, b) { // the lagna is not in Planets
			return fmt.Errorf("%w: %q", ErrBody, b)
		}
		if slices.Contains(req.Bodies[:i], b) {
			return fmt.Errorf("%w: %s", ErrDuplicate, b)
		}
	}
	if !req.To.After(req.From) {
		return fmt.Errorf("%w: %s to %s", ErrOrder, req.From.Format(time.RFC3339), req.To.Format(time.RFC3339))
	}
	for _, t := range []time.Time{req.From, req.To} {
		if _, err := engine.Positions(t); err != nil {
			return err
		}
	}
	if req.To.After(req.From.AddDate(MaxYears, 0, 0)) {
		return fmt.Errorf("%w: more than %d years", ErrTooLong, MaxYears)
	}
	return nil
}

// event reads the transit chart at the minute of the flip.
func (f flip) event(natal model.Chart) (model.TransitEvent, error) {
	t, err := At(natal, timeOf(f.at))
	if err != nil {
		return model.TransitEvent{}, err
	}
	e := model.TransitEvent{Kind: f.kind, Time: t.Moment, Body: f.body, Aspects: []model.Aspect{}}
	for _, p := range t.Placements {
		if p.Body == f.body {
			e.Transit = p
		}
	}
	e.FromSign, e.ToSign = e.Transit.Sign, e.Transit.Sign
	if f.kind == model.Ingress {
		e.FromSign, e.ToSign = f.from+1, f.to+1
	}
	for _, a := range t.Aspects {
		if a.A == f.body {
			e.Aspects = append(e.Aspects, a)
		}
	}
	return e, nil
}

// sortFlips orders by time, then model.Planets order, then ingress first.
func sortFlips(f []flip) {
	slices.SortStableFunc(f, func(a, b flip) int {
		return cmp.Or(cmp.Compare(a.at, b.at),
			cmp.Compare(slices.Index(model.Planets, a.body), slices.Index(model.Planets, b.body)))
	})
}
