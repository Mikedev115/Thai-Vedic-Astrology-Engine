package scan

import (
	"slices"
	"time"

	"aetoxastro/internal/engine"
	"aetoxastro/internal/model"
)

// paceRule says when a planet that goes forward is slow (มนท์) or fast (เสริด),
// in degrees a day.
//
// The limits are those of MyHora: they were read off its Lahiri calendar, where
// they explain 99.5% or more of the days. The Suriyayat speed of a planet jumps
// from step to step of the shadow table, so it is averaged over the days before
// and after first. How many days was chosen to fit MyHora's Suriyayat calendar.
// See docs/space.md.
type paceRule struct {
	slow, fast float64
	around     int
}

var paceRules = map[model.Body]paceRule{
	model.Mercury: {0.90, 1.70, 0},
	model.Venus:   {0.60, 1.25, 15},
	model.Mars:    {0.27, 0.68, 36},
	model.Jupiter: {0.05, 0.20, 23},
	model.Saturn:  {0.025, 0.10, 20},
}

const paceMargin = 36 // the largest around

// Paces says how every body in model.Planets order moves on count days in a row,
// by Suriyayat. พักร is the Retrograde of the engine. The Sun and the Moon are
// always usual, Rahu and Ketu always go backward, and Uranus has no มนท์ or เสริด.
func Paces(from time.Time, count int) ([][]model.Pace, error) {
	const day = 24 * time.Hour
	days := make([][]model.Position, count+2*paceMargin)
	for i := range days {
		pos, err := engine.Positions(inside(from.Add(time.Duration(i-paceMargin) * day)))
		if err != nil {
			return nil, err
		}
		days[i] = pos
	}
	out := make([][]model.Pace, count)
	for i := range out {
		out[i] = make([]model.Pace, len(model.Planets))
	}
	for k := range days[0] {
		body := days[0][k].Body
		column := slices.Index(model.Planets, body)
		rule, ruled := paceRules[body]
		sum := make([]float64, len(days)+1)
		for i, pos := range days {
			sum[i+1] = sum[i] + pos[k].Speed
		}
		for i := range out {
			at := i + paceMargin
			pace := model.PaceUsual
			switch mean := (sum[at+rule.around+1] - sum[at-rule.around]) / float64(2*rule.around+1); {
			case days[at][k].Retrograde:
				pace = model.PaceBack
			case !ruled:
			case mean < rule.slow:
				pace = model.PaceSlow
			case mean >= rule.fast:
				pace = model.PaceFast
			}
			out[i][column] = pace
		}
	}
	return out, nil
}
