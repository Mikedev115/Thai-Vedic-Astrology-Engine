package reading

import (
	"encoding/json"
	"errors"
	"testing"

	"aetoxastro/internal/engine"
	"aetoxastro/internal/model"
)

var sample = model.BirthData{
	Name: "ตัวอย่าง ก", Year: 1988, Month: 3, Day: 10, Hour: 6, Minute: 30,
	Lat: 16.2067, Lon: 104.555, Place: "เลิงนกทา", Timezone: "Asia/Bangkok",
}

func TestOf(t *testing.T) {
	c, err := Of(sample)
	if err != nil {
		t.Fatal(err)
	}
	// 10 March 1988 was a Thursday; the lagna stands at 29°58′ Aquarius.
	if c.Taksa == nil || c.Taksa.BirthBody != model.Jupiter {
		t.Errorf("taksa = %+v, want a Thursday birth", c.Taksa)
	}
	if c.D1.LagnaSign != 11 {
		t.Errorf("lagna sign = %d, want 11", c.D1.LagnaSign)
	}
	for _, d := range []model.Division{c.D1, c.D3, c.D9} {
		if len(d.Placements) != 11 || d.Placements[0].House != 1 {
			t.Errorf("%s: %d placements, lagna in house %d", d.Name, len(d.Placements), d.Placements[0].House)
		}
	}
	if len(c.Dashas) == 0 || !c.Dashas[0].Start.Equal(c.Moment) {
		t.Error("the first dasha must start at birth")
	}
	raw, err := json.Marshal(c)
	if err != nil {
		t.Fatal(err)
	}
	var back model.Chart
	if err := json.Unmarshal(raw, &back); err != nil {
		t.Fatal(err)
	}
}

func TestOfRejectsBadBirths(t *testing.T) {
	b := sample
	b.Month, b.Day = 2, 30
	if _, err := Of(b); !errors.Is(err, engine.ErrDate) {
		t.Errorf("30 February: err = %v", err)
	}
	b = sample
	b.Timezone = "Mars/Olympus"
	if _, err := Of(b); !errors.Is(err, engine.ErrTimezone) {
		t.Errorf("bad timezone: err = %v", err)
	}
}
