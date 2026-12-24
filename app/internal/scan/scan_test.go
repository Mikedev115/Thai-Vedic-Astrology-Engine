package scan

import (
	"context"
	"encoding/json"
	"errors"
	"math"
	"reflect"
	"slices"
	"testing"
	"time"

	"aetoxastro/internal/engine"
	"aetoxastro/internal/model"
	"aetoxastro/internal/reading"
)

// An invented birth.
var birth = model.BirthData{
	Name: "ทดสอบ", Year: 1988, Month: 8, Day: 19, Hour: 14, Minute: 25,
	Lat: 13.75, Lon: 100.5, Place: "กรุงเทพฯ", Timezone: "Asia/Bangkok",
}

func date(y, m, d int) time.Time { return time.Date(y, time.Month(m), d, 0, 0, 0, 0, time.UTC) }

func request(from, to time.Time, bodies ...model.Body) model.ScanRequest {
	return model.ScanRequest{Natal: birth, From: from, To: to, Bodies: bodies}
}

func run(t *testing.T, req model.ScanRequest) []model.TransitEvent {
	t.Helper()
	res, err := Run(context.Background(), req, nil)
	if err != nil {
		t.Fatal(err)
	}
	return res.Events
}

// neighbours: 1 forward, -1 backward, 0 not next to each other.
func neighbours(from, to int) int {
	switch (to - from + 12) % 12 {
	case 1:
		return 1
	case 11:
		return -1
	}
	return 0
}

func TestEvents(t *testing.T) {
	from, to := date(1925, 1, 1), date(1945, 1, 1)
	res, err := Run(context.Background(), request(from, to, model.Planets...), nil)
	if err != nil {
		t.Fatal(err)
	}
	natal, err := reading.Of(birth)
	if err != nil {
		t.Fatal(err)
	}
	if !reflect.DeepEqual(res.Natal, natal) || !reflect.DeepEqual(res.Request, request(from, to, model.Planets...)) {
		t.Error("the natal chart or the request did not come back unchanged")
	}

	type key struct {
		body    model.Body
		ingress bool
	}
	last := map[key]model.TransitEvent{}
	count := map[model.Body]map[model.EventKind]int{}
	wraps := map[int]int{}
	prev := from
	for _, e := range res.Events {
		if e.Time.Before(prev) || e.Time.After(to) {
			t.Fatalf("%v %s is out of order or out of the period", e.Time, e.Body)
		}
		prev = e.Time
		if e.Time.Location() != time.UTC || e.Time.Second() != 0 || e.Time.Nanosecond() != 0 {
			t.Errorf("%v is not a whole UTC minute", e.Time)
		}
		if count[e.Body] == nil {
			count[e.Body] = map[model.EventKind]int{}
		}
		count[e.Body][e.Kind]++

		k := key{e.Body, e.Kind == model.Ingress}
		before, seen := last[k]
		last[k] = e
		tr := e.Transit
		if seen && !e.Time.After(before.Time) {
			t.Errorf("%s has two events at %v", e.Body, e.Time)
		}
		if k.ingress {
			step := neighbours(e.FromSign, e.ToSign)
			if step == 0 || seen && before.ToSign != e.FromSign {
				t.Errorf("%v %s: %d to %d after %d", e.Time, e.Body, e.FromSign, e.ToSign, before.ToSign)
			}
			if e.FromSign+e.ToSign == 13 && step != 0 && (e.FromSign == 1 || e.ToSign == 1) {
				wraps[step]++
			}
			// Within the flutter of the boundary it has just crossed.
			off := tr.DegreeInSign
			if step < 0 {
				off = 30 - off
			}
			if off > 0.6 {
				t.Errorf("%v %s enters %d at %.2f°", e.Time, e.Body, e.ToSign, tr.DegreeInSign)
			}
		} else {
			if e.FromSign != e.ToSign {
				t.Errorf("%v %s: station with two signs", e.Time, e.Body)
			}
			if seen && before.Kind == e.Kind {
				t.Errorf("%v %s: %s twice", e.Time, e.Body, e.Kind)
			}
			if tr.Retrograde != (e.Kind == model.Retrograde) {
				t.Errorf("%v %s: %s but Retrograde is %v", e.Time, e.Body, e.Kind, tr.Retrograde)
			}
		}

		pos, err := engine.Positions(e.Time)
		if err != nil {
			t.Fatal(err)
		}
		p := pos[slices.Index(model.Planets, e.Body)]
		if tr.Body != e.Body || tr.Sign != e.ToSign || math.Abs(tr.Longitude-p.Longitude) > 1e-9 ||
			tr.Speed != p.Speed || tr.Retrograde != p.Retrograde {
			t.Errorf("%v %s: transit %+v is not the engine position %+v", e.Time, e.Body, tr.Position, p)
		}
		if want := (tr.Sign-natal.D1.LagnaSign+12)%12 + 1; tr.House != want {
			t.Errorf("%v %s: house %d, want %d from the natal lagna", e.Time, e.Body, tr.House, want)
		}
		for _, a := range e.Aspects {
			if a.A != e.Body {
				t.Errorf("%v %s: aspect of %s", e.Time, e.Body, a.A)
			}
		}
	}

	if wraps[1] == 0 || wraps[-1] == 0 {
		t.Errorf("passages between sign 12 and 1: %v, want both directions", wraps)
	}
	// 20 years: 240 months, 7305 days / 27.32 × 12 signs.
	if n := count[model.Sun][model.Ingress]; n != 240 {
		t.Errorf("Sun: %d ingresses", n)
	}
	if n := count[model.Moon][model.Ingress]; n < 3205 || n > 3212 {
		t.Errorf("Moon: %d ingresses", n)
	}
	for _, b := range []model.Body{model.Sun, model.Moon, model.Rahu, model.Ketu} {
		if count[b][model.Retrograde]+count[b][model.Direct] != 0 {
			t.Errorf("%s has stations", b)
		}
	}
	// One retrograde spell in each synodic period: 780, 116, 399, 584, 378 and
	// 370 days.
	for b, n := range map[model.Body]int{model.Mars: 9, model.Mercury: 63, model.Jupiter: 18, model.Venus: 12, model.Saturn: 19, model.Uranus: 20} {
		if got := count[b][model.Retrograde]; got < n-1 || got > n+1 {
			t.Errorf("%s turned retrograde %d times, want about %d", b, got, n)
		}
	}
}

// Mars pauses twice at this station: direct on 19 March 1931, backward again on
// the 21st, direct for good on the 23rd.
func TestOneStation(t *testing.T) {
	var got []model.TransitEvent
	for _, e := range run(t, request(date(1931, 2, 1), date(1931, 5, 1), model.Mars)) {
		if e.Kind != model.Ingress {
			got = append(got, e)
		}
	}
	if len(got) != 1 || got[0].Kind != model.Direct || got[0].Time.Format("2006-01-02")[:9] != "1931-03-2" {
		t.Errorf("got %+v", got)
	}
}

func TestEnds(t *testing.T) {
	bodies := []model.Body{model.Moon, model.Mars, model.Venus}
	all := run(t, request(date(2031, 1, 1), date(2032, 1, 1), bodies...))
	if len(all) < 150 {
		t.Fatalf("%d events", len(all))
	}
	// Every event is found from any period that holds it, and only from those.
	for i := 0; i < len(all); i += 12 {
		e := all[i]
		for _, c := range []struct {
			from, to time.Duration
			want     bool
		}{
			{0, time.Hour, true},
			{-time.Hour, 0, true},
			{0, time.Second, true},
			{-time.Hour, -time.Second, false},
			{time.Second, time.Hour, false},
			{time.Second, 2 * time.Second, false}, // holds no whole minute
		} {
			got := run(t, request(e.Time.Add(c.from), e.Time.Add(c.to), e.Body))
			found := slices.ContainsFunc(got, func(x model.TransitEvent) bool { return reflect.DeepEqual(x, e) })
			if found != c.want {
				t.Errorf("%s %v, period %v to %v: found %v", e.Body, e.Time, c.from, c.to, found)
			}
		}
	}
	// Two halves give the whole.
	cut := date(2031, 6, 17)
	halves := append(run(t, request(date(2031, 1, 1), cut, bodies...)),
		run(t, request(cut.Add(time.Minute), date(2032, 1, 1), bodies...))...)
	if !reflect.DeepEqual(halves, all) {
		t.Errorf("halves give %d events, the whole %d", len(halves), len(all))
	}
}

func TestZones(t *testing.T) {
	bkk := time.FixedZone("+07", 7*3600)
	utc := run(t, request(date(2027, 1, 1), date(2027, 3, 1), model.Moon, model.Sun))
	local := run(t, request(date(2027, 1, 1).In(bkk), date(2027, 3, 1).In(bkk), model.Moon, model.Sun))
	if len(utc) == 0 || !reflect.DeepEqual(utc, local) {
		t.Errorf("%d events in UTC, %d in local time", len(utc), len(local))
	}
}

func TestEngineYears(t *testing.T) {
	first := time.Date(engine.MinYear, 1, 1, 0, 0, 0, 0, time.UTC)
	last := time.Date(engine.MaxYear, 12, 31, 23, 59, 0, 0, time.UTC)
	for _, r := range [][2]time.Time{{first, first.AddDate(0, 2, 0)}, {last.AddDate(0, -2, 0), last}} {
		if n := len(run(t, request(r[0], r[1], model.Moon))); n < 25 || n > 28 {
			t.Errorf("%v: %d events", r[0], n)
		}
	}
}

func TestNoEvents(t *testing.T) {
	res, err := Run(context.Background(), request(date(2027, 1, 1), date(2027, 1, 2), model.Uranus), nil)
	if err != nil {
		t.Fatal(err)
	}
	if b, err := json.Marshal(res.Events); err != nil || string(b) != "[]" {
		t.Errorf("events in JSON: %s %v", b, err)
	}
}

func TestProgress(t *testing.T) {
	for _, req := range []model.ScanRequest{
		request(date(2020, 1, 1), date(2025, 1, 1), model.Planets...),
		request(date(2027, 1, 1), date(2027, 1, 2), model.Uranus),
	} {
		var seen []float64
		if _, err := Run(context.Background(), req, func(f float64) { seen = append(seen, f) }); err != nil {
			t.Fatal(err)
		}
		if !slices.IsSorted(seen) || seen[0] != 0 || seen[len(seen)-1] != 1 {
			t.Errorf("progress %v", seen)
		}
		if i := slices.Index(seen, 1); i != len(seen)-1 {
			t.Error("1 was reported before the end")
		}
	}
}

func TestCancel(t *testing.T) {
	req := request(date(1950, 1, 1), date(2070, 1, 1), model.Planets...)
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if _, err := Run(ctx, req, nil); err != context.Canceled {
		t.Errorf("cancelled before: %v", err)
	}
	for _, at := range []float64{0, 0.01, 0.9} { // at the start, in the search, reading charts
		if at == 0.9 {
			req.To = date(1955, 1, 1)
		}
		ctx, cancel := context.WithCancel(context.Background())
		var stopped time.Time
		res, err := Run(ctx, req, func(f float64) {
			if f >= at && stopped.IsZero() {
				stopped = time.Now()
				cancel()
			}
		})
		took := time.Since(stopped)
		cancel()
		if err != context.Canceled || res.Events != nil {
			t.Errorf("cancelled at %v: %v", at, err)
		}
		if took > time.Second {
			t.Errorf("cancelled at %v: took %v to stop", at, took)
		}
	}
	ctx, cancel = context.WithTimeout(context.Background(), time.Millisecond)
	defer cancel()
	if _, err := Run(ctx, request(date(1950, 1, 1), date(2070, 1, 1), model.Planets...), nil); err != context.DeadlineExceeded {
		t.Errorf("deadline: %v", err)
	}
}

func TestErrors(t *testing.T) {
	from, to := date(2020, 1, 1), date(2021, 1, 1)
	bad := birth
	bad.Month = 13
	for _, c := range []struct {
		name string
		req  model.ScanRequest
		want error
	}{
		{"no bodies", request(from, to), ErrNoBodies},
		{"lagna", request(from, to, model.Sun, model.Lagna), ErrBody},
		{"unknown", request(from, to, "Pluto"), ErrBody},
		{"twice", request(from, to, model.Sun, model.Moon, model.Sun), ErrDuplicate},
		{"backwards", request(to, from, model.Sun), ErrOrder},
		{"empty period", request(from, from, model.Sun), ErrOrder},
		{"no dates", request(time.Time{}, time.Time{}, model.Sun), ErrOrder},
		{"no start", request(time.Time{}, to, model.Sun), engine.ErrRange},
		{"too early", request(date(1590, 1, 1), date(1610, 1, 1), model.Sun), engine.ErrRange},
		{"too late", request(date(2390, 1, 1), date(2410, 1, 1), model.Sun), engine.ErrRange},
		{"Buddhist year", request(date(2563, 1, 1), date(2564, 1, 1), model.Sun), engine.ErrRange},
		{"too long", request(from, from.AddDate(MaxYears, 0, 0).Add(time.Minute), model.Sun), ErrTooLong},
		{"bad birth", model.ScanRequest{Natal: bad, From: from, To: to, Bodies: []model.Body{model.Sun}}, engine.ErrDate},
	} {
		if _, err := Run(context.Background(), c.req, nil); !errors.Is(err, c.want) {
			t.Errorf("%s: %v, want %v", c.name, err, c.want)
		}
	}
	if err := check(request(from, from.AddDate(MaxYears, 0, 0), model.Sun)); err != nil {
		t.Errorf("exactly %d years: %v", MaxYears, err)
	}
}

func TestAt(t *testing.T) {
	natal, err := reading.Of(birth)
	if err != nil {
		t.Fatal(err)
	}
	at := time.Date(2029, 5, 6, 21, 40, 17, 0, time.FixedZone("+07", 7*3600))
	tr, err := At(natal, at)
	if err != nil {
		t.Fatal(err)
	}
	if !tr.Moment.Equal(at) || tr.Moment.Location() != time.UTC || tr.LagnaSign != natal.D1.LagnaSign {
		t.Errorf("moment %v, lagna %d", tr.Moment, tr.LagnaSign)
	}
	pos, err := engine.Positions(at)
	if err != nil {
		t.Fatal(err)
	}
	if len(tr.Placements) != len(model.Planets) {
		t.Fatalf("%d placements", len(tr.Placements))
	}
	for i, p := range tr.Placements {
		if p.Body != model.Planets[i] || math.Abs(p.Longitude-pos[i].Longitude) > 1e-9 {
			t.Errorf("placement %d is %s at %v, want %+v", i, p.Body, p.Longitude, pos[i])
		}
		if want := (p.Sign-natal.D1.LagnaSign+12)%12 + 1; p.House != want {
			t.Errorf("%s: house %d, want %d", p.Body, p.House, want)
		}
		for _, n := range natal.D1.Placements {
			if n.Body == p.Body && !slices.Equal(n.Lordships, p.Lordships) {
				t.Errorf("%s: rules %v, natal %v", p.Body, p.Lordships, n.Lordships)
			}
		}
	}
	// The aspects are exactly those of a direct check with the default orbs.
	orbs := map[int]float64{0: 8, 60: 6, 90: 7, 120: 8, 180: 8}
	want := 0
	for _, p := range tr.Placements {
		for _, n := range natal.D1.Placements {
			d := math.Abs(p.Longitude - n.Longitude)
			d = min(d, 360-d)
			for angle, orb := range orbs {
				if math.Abs(d-float64(angle)) > orb {
					continue
				}
				want++
				if !slices.ContainsFunc(tr.Aspects, func(a model.Aspect) bool {
					return a.A == p.Body && a.B == n.Body && a.Angle == angle && math.Abs(a.Orb-math.Abs(d-float64(angle))) < 1e-9
				}) {
					t.Errorf("%s %d %s is missing", p.Body, angle, n.Body)
				}
			}
		}
	}
	if len(tr.Aspects) != want {
		t.Errorf("%d aspects, want %d", len(tr.Aspects), want)
	}

	if _, err := At(model.Chart{}, at); !errors.Is(err, ErrNatal) {
		t.Errorf("empty natal chart: %v", err)
	}
	if _, err := At(natal, date(2569, 1, 1)); !errors.Is(err, engine.ErrRange) {
		t.Errorf("Buddhist year: %v", err)
	}
}

func TestPathStaysInsideTheEngine(t *testing.T) {
	day := 24 * time.Hour
	for _, from := range []time.Time{date(1590, 1, 1), date(2400, 12, 1)} {
		path, err := Path(from, 10*day, 500)
		if err != nil || len(path) != 500 {
			t.Fatalf("%s: %d moments, %v", from, len(path), err)
		}
		for _, p := range path {
			for _, x := range p {
				if x < 0 || x >= 360 {
					t.Fatalf("%s: longitude %v", from, x)
				}
			}
		}
	}
}

// The dial moves along Path and rests on Sky, and the houses come from At. All
// three must be one sky, or a planet jumps when the timeline stops.
func TestPathSkyAndAtAreOneSky(t *testing.T) {
	natal, err := reading.Of(birth)
	if err != nil {
		t.Fatal(err)
	}
	for from := date(1601, 1, 1); from.Year() < 2400; from = from.Add(1111*24*time.Hour + 7*time.Hour + 13*time.Minute + 17*time.Second) {
		path, err := Path(from, time.Minute, 1)
		if err != nil {
			t.Fatal(err)
		}
		sky, err := Sky(from)
		if err != nil {
			t.Fatal(err)
		}
		at, err := At(natal, from)
		if err != nil {
			t.Fatal(err)
		}
		if !sky.Moment.Equal(from) || !at.Moment.Equal(from) {
			t.Fatalf("asked for %s, got %s and %s", from, sky.Moment, at.Moment)
		}
		for i, p := range sky.Placements {
			if p.Body != model.Planets[i] || p.Longitude != path[0][i] || p.Position != at.Placements[i].Position {
				t.Fatalf("%s %s: sky %v, path %v, at %v", from, p.Body, p.Longitude, path[0][i], at.Placements[i].Longitude)
			}
		}
	}
}

func BenchmarkFourBodies10Years(b *testing.B) {
	for b.Loop() {
		if _, err := Run(context.Background(), request(date(2025, 1, 1), date(2035, 1, 1), model.Jupiter, model.Saturn, model.Rahu, model.Uranus), nil); err != nil {
			b.Fatal(err)
		}
	}
}

func BenchmarkAllBodies120Years(b *testing.B) {
	for b.Loop() {
		if _, err := Run(context.Background(), request(date(1950, 1, 1), date(2070, 1, 1), model.Planets...), nil); err != nil {
			b.Fatal(err)
		}
	}
}
