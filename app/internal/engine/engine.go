// Package engine computes planet positions by the Thai Suriyayat rules and the
// sidereal ascendant (ลัคนา) with the Lahiri ayanamsa. It uses the standard
// library only. Sources, conventions and accuracy: docs/calculation-engine.md.
package engine

import (
	"errors"
	"fmt"
	"math"
	"time"
	_ "time/tzdata" // zone rules for machines without Go or a system database

	"aetoxastro/internal/model"
)

// Years accepted by Moment, Positions and Lagna.
const (
	MinYear = 1600
	MaxYear = 2400
)

// Errors returned, wrapped with details, so that callers can translate them.
var (
	ErrDate       = errors.New("invalid date or time")
	ErrNoSuchTime = errors.New("this local time does not exist: the clocks were moved forward over it")
	ErrTimezone   = errors.New("unknown timezone")
	ErrPlace      = errors.New("coordinates out of range")
	ErrRange      = errors.New("year out of range")
)

// almanacOffset is the clock of the Suriyayat day, UTC+6:42: Bangkok mean time,
// for which Thai almanacs are printed. Every moment, in Thailand or abroad, is
// read on this one clock.
const almanacOffset = 6*3600 + 42*60

var bodies = map[model.Body]func(rounding, clock) float64{
	model.Sun:     trueSun,
	model.Moon:    trueMoon,
	model.Mars:    mars.trueLongitude,
	model.Mercury: mercury.trueLongitude,
	model.Jupiter: jupiter.trueLongitude,
	model.Venus:   venus.trueLongitude,
	model.Saturn:  saturn.trueLongitude,
	model.Rahu:    trueRahu,
	model.Ketu:    trueKetu,
	model.Uranus:  uranus.trueLongitude,
}

// almanacClock reads t on the Suriyayat clock, moved by some days.
func almanacClock(t time.Time, days float64) clock {
	const unixJDN = 2440588 // Julian day number of 1 January 1970
	s := t.Unix() + almanacOffset
	day := s / 86400
	if s%86400 < 0 {
		day--
	}
	secs := float64(s-day*86400) + days*daySecs
	shift := math.Floor(secs / daySecs)
	return clock{
		horakhun: float64(day+unixJDN-epochJDN) + shift,
		seconds:  secs - shift*daySecs,
	}
}

// Positions returns the ten bodies in model.Planets order. Longitudes are whole
// arcminutes, as the traditional rules produce them. Speed is the motion over
// the day centred on t, from the same formulas without their rounding.
func Positions(t time.Time) ([]model.Position, error) {
	if err := checkYear(t); err != nil {
		return nil, err
	}
	now, before, after := almanacClock(t, 0), almanacClock(t, -0.5), almanacClock(t, 0.5)
	out := make([]model.Position, 0, len(model.Planets))
	for _, b := range model.Planets {
		f, ok := bodies[b]
		if !ok {
			return nil, fmt.Errorf("engine: no Suriyayat rule for %s", b)
		}
		speed := (mod(f(smooth, after)-f(smooth, before)+half, circle) - half) / 60
		out = append(out, model.Position{
			Body:       b,
			Longitude:  f(traditional, now) / 60,
			Speed:      speed,
			Retrograde: speed < 0,
		})
	}
	return out, nil
}

// Moment converts a local birth time to UTC. Of two moments with the same clock
// reading, when clocks go back, it returns the first.
func Moment(b model.BirthData) (time.Time, error) {
	if b.Year < MinYear || b.Year > MaxYear {
		return time.Time{}, fmt.Errorf("%w: %d is not in %d-%d CE", ErrRange, b.Year, MinYear, MaxYear)
	}
	naive := time.Date(b.Year, time.Month(b.Month), b.Day, b.Hour, b.Minute, 0, 0, time.UTC)
	if !sameClock(naive, b) {
		return time.Time{}, fmt.Errorf("%w: %04d-%02d-%02d %02d:%02d", ErrDate, b.Year, b.Month, b.Day, b.Hour, b.Minute)
	}
	if err := checkPlace(b.Lat, b.Lon); err != nil {
		return time.Time{}, err
	}
	loc, err := location(b.Timezone)
	if err != nil {
		return time.Time{}, err
	}
	// Try the offsets in force a day either side; the earliest moment that reads
	// back as the same clock time is the answer.
	var found time.Time
	for _, near := range []time.Duration{-24 * time.Hour, 24 * time.Hour} {
		_, offset := naive.Add(near).In(loc).Zone()
		t := naive.Add(-time.Duration(offset) * time.Second)
		if sameClock(t.In(loc), b) && (found.IsZero() || t.Before(found)) {
			found = t
		}
	}
	if found.IsZero() {
		return time.Time{}, fmt.Errorf("%w: %04d-%02d-%02d %02d:%02d in %s", ErrNoSuchTime, b.Year, b.Month, b.Day, b.Hour, b.Minute, b.Timezone)
	}
	return found, nil
}

func location(timezone string) (*time.Location, error) {
	// LoadLocation gives UTC for "" and the computer's own zone for "Local".
	if timezone == "" || timezone == "Local" {
		return nil, fmt.Errorf("%w: %q", ErrTimezone, timezone)
	}
	loc, err := time.LoadLocation(timezone)
	if err != nil {
		return nil, fmt.Errorf("%w: %q", ErrTimezone, timezone)
	}
	return loc, nil
}

func sameClock(t time.Time, b model.BirthData) bool {
	return t.Year() == b.Year && int(t.Month()) == b.Month && t.Day() == b.Day &&
		t.Hour() == b.Hour && t.Minute() == b.Minute
}

// checkYear allows a day of slack so that every result of Moment is accepted.
func checkYear(t time.Time) error {
	if t.UTC().AddDate(0, 0, 1).Year() < MinYear || t.UTC().AddDate(0, 0, -1).Year() > MaxYear {
		return fmt.Errorf("%w: %d is not in %d-%d CE", ErrRange, t.UTC().Year(), MinYear, MaxYear)
	}
	return nil
}

func checkPlace(lat, lon float64) error {
	// Written so that NaN fails too.
	if !(lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180) {
		return fmt.Errorf("%w: latitude %g, longitude %g", ErrPlace, lat, lon)
	}
	return nil
}
