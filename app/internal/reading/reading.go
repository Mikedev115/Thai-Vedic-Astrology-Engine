// Package reading joins the engine, the chart rules and Taksa into one call.
package reading

import (
	"fmt"
	"time"

	"aetoxastro/internal/chart"
	"aetoxastro/internal/engine"
	"aetoxastro/internal/model"
	"aetoxastro/internal/taksa"
)

// Of calculates the full chart of one birth.
func Of(b model.BirthData) (model.Chart, error) {
	moment, err := engine.Moment(b)
	if err != nil {
		return model.Chart{}, err
	}
	pos, err := engine.Positions(moment)
	if err != nil {
		return model.Chart{}, err
	}
	lagna, err := engine.Lagna(moment, b.Lat, b.Lon)
	if err != nil {
		return model.Chart{}, err
	}
	c, err := chart.Build(b, moment, lagna, pos)
	if err != nil {
		return model.Chart{}, err
	}
	extras, err := engine.Extras(moment, b.Lat, b.Lon)
	if err != nil {
		return model.Chart{}, err
	}
	if c, err = chart.WithExtras(c, extras); err != nil {
		return model.Chart{}, err
	}
	loc, err := time.LoadLocation(b.Timezone)
	if err != nil {
		return model.Chart{}, fmt.Errorf("reading: timezone: %w", err)
	}
	local := moment.In(loc)
	t, err := taksa.Read(local, taksa.DayStart(local))
	if err != nil {
		return model.Chart{}, err
	}
	c.Taksa = &t
	return c, nil
}
