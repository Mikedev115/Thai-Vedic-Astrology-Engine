package engine

import (
	"math"
	"testing"
	"time"

	"aetoxastro/internal/model"
)

var (
	bangkokMean = time.FixedZone("UTC+6:42", almanacOffset)
	thaiTime    = time.FixedZone("UTC+7", 7*3600)
)

// endOfDay is 24:00 of a date on the almanac clock, the moment Thai almanacs print.
func endOfDay(y, m, d int) time.Time {
	return time.Date(y, time.Month(m), d, 24, 0, 0, 0, bangkokMean)
}

func positions(t *testing.T, at time.Time) []model.Position {
	t.Helper()
	p, err := Positions(at)
	if err != nil {
		t.Fatal(err)
	}
	return p
}

// signed brings a difference of longitudes, in degrees, into [-180, 180).
func signed(d float64) float64 { return mod(d+180, 360) - 180 }

func arcmin(p model.Position) int { return int(math.Round(p.Longitude * 60)) }

// The day count and the kammatchaphon, against printed worked examples.
func TestDayNumbers(t *testing.T) {
	horakhun := []struct{ y, m, d, want int }{
		{2014, 5, 22, 502633},  // hippohoro.blogspot.com/2014/06/blog-post_13.html
		{2026, 12, 16, 507224}, // MyHora, daily page for 16 December 2569
	}
	for _, h := range horakhun {
		at := time.Date(h.y, time.Month(h.m), h.d, 12, 0, 0, 0, bangkokMean)
		c := almanacClock(at, 0)
		if int(c.horakhun) != h.want || c.seconds != 43200 {
			t.Errorf("%d-%d-%d: horakhun %v at %v s, want %d at noon", h.y, h.m, h.d, c.horakhun, c.seconds, h.want)
		}
	}
	// วาร: horakhun ÷ 7 leaves 1 for Sunday and 0 for Saturday, before 1970 too.
	for d := 0; d < 200000; d += 997 {
		at := time.Date(1700, 1, 1, 9, 0, 0, 0, bangkokMean).AddDate(0, 0, d)
		if got := int(almanacClock(at, 0).horakhun) % 7; got != (int(at.Weekday())+1)%7 {
			t.Fatalf("%s: วาร %d", at, got)
		}
	}
	// อัตตาเถลิงศก: horakhun and kammatchaphon of the new year day.
	newYears := []struct{ cs, horakhun, kammat int }{
		{1376, 502597, 395}, // hippohoro, as above
		{1345, 491274, 412}, // astroneemo.net/articles/1177.html
		{1388, 506980, 311}, // MyHora
	}
	for _, n := range newYears {
		k := kammat(traditional, clock{horakhun: float64(n.horakhun), seconds: daySecs})
		if got := int(k) - n.cs*yearKam; got != n.kammat {
			t.Errorf("CS %d: kammatchaphon %d, want %d", n.cs, got, n.kammat)
		}
	}
}

// The spreadsheet example of SIRA parts 4-11: 14 March 2551 BE at 24:00.
func TestSiraWorkedExample(t *testing.T) {
	at := endOfDay(2008, 3, 14)
	c := almanacClock(at, 0)
	if got := meanSun(traditional, kammat(traditional, c)); got != 19708 {
		t.Errorf("mean Sun %v, want 19708", got)
	}
	if got := power(traditional, c); got != 16414085 {
		t.Errorf("กำลังพระมานัตต์ %v, want 16414085", got)
	}
	p := positions(t, at)
	for i, want := range []int{11*1800 + 0*60 + 31, 2*1800 + 3*60 + 19, 2*1800 + 10*60 + 5} {
		if got := arcmin(p[i]); got != want {
			t.Errorf("%s %d, want %d", p[i].Body, got, want)
		}
	}
}

// astroneemo.net/articles/1182.html: a mean Sun of 6 signs 12°9′ gives a true Sun
// of 6 signs 10°7′. (Other steps of that series contain slips in the arithmetic.)
func TestSunEquation(t *testing.T) {
	if got := luminary(traditional, 11529, 4800, &sunChaya); got != 11407 {
		t.Errorf("true Sun %v, want 11407", got)
	}
}

// RK prints the same rules for the Rattanakosin era, which begins 534 solar years
// after CS 610, so every constant differs but the mean longitudes must not. The
// numbers below are from its pages 14-16. This checks every rate and epoch, Uranus
// included, against a source independent of the CS constants. Three figures are
// unclear in the scan and follow the arithmetic here: 170 for Mars (could be 180),
// 162 for Venus (looks like 116) and 27 minutes for Uranus (looks like 28). They
// can move a mean longitude by one minute at most.
func TestRattanakosinConstants(t *testing.T) {
	const shift = 534 * circle
	f := math.Floor
	dms := func(s, d, m float64) float64 { return s*sign + d*60 + m }
	rk := []struct {
		name string
		cs   func(rounding, float64) float64
		rs   func(s float64) float64
	}{
		{"Mars", mars.mean, func(s float64) float64 { return f(s/2) + f((s*16+170)/505) + dms(2, 1, 6) }},
		{"Mercury", mercury.mean, func(s float64) float64 { return s*4 + f((s*7+36)/46) + dms(9, 1, 16) }},
		{"Jupiter", jupiter.mean, func(s float64) float64 { return f(s/12) + f((s+768)/1032) + dms(8, 4, 33) }},
		{"Venus", venus.mean, func(s float64) float64 { return f(s*10/6) - f((s*10+162)/243) + dms(6, 11, 18) }},
		{"Saturn", saturn.mean, func(s float64) float64 { return f(s/30) + f((s*6+6400)/10000) + dms(8, 2, 24) }},
		{"Uranus", uranus.mean, func(s float64) float64 { return f((s+24)/84) + f((s+4896)/7224) + dms(2, 6, 27) }},
		{"Rahu", func(r rounding, s float64) float64 { return r(s/20) + r(s/265) },
			func(s float64) float64 { return f(s/20) + f((s+10)/265) + dms(8, 17, 26) }},
	}
	for _, p := range rk {
		for s := 0.0; s < 250*circle; s += 977 {
			a, b := mod(p.cs(traditional, s+shift), circle), mod(p.rs(s), circle)
			if a != b {
				t.Errorf("%s at %v: %v by the CS constants, %v by the RS constants", p.name, s, a, b)
				break
			}
		}
	}
}

// Rows of MyHora's ปฏิทินโหราศาสตร์ไทย สุริยยาตร์, arcminutes at 24:00 UTC+6:42 in
// model.Planets order, as transcribed in github.com/Lucifer-911GT/suriyayatra
// (test/ephemeris-data.ts). MyHora states that it was checked against the printed
// almanacs for 2417-2479 and 2504-2553 BE. Years are BE.
func TestPublishedAlmanac(t *testing.T) {
	rows := [][13]int{
		{2300, 1, 1, 15686, 2486, 15469, 16012, 12282, 13361, 17147, 7462, 15175, 18937},
		{2300, 4, 17, 477, 21554, 20345, 185, 12464, 21120, 17830, 7125, 11803, 19171},
		{2300, 10, 17, 11046, 14513, 6280, 10488, 12747, 12925, 17474, 6543, 5981, 19156},
		{2520, 1, 17, 16426, 15038, 15588, 14833, 1676, 19149, 6469, 11092, 7317, 11511},
		{2520, 4, 17, 249, 21480, 19718, 529, 2370, 21462, 6177, 10806, 4454, 11490},
		{2520, 7, 17, 5472, 6545, 2193, 6806, 3657, 2701, 6632, 10516, 1559, 11438},
		{2520, 10, 25, 11290, 21332, 5788, 12028, 4450, 9907, 7348, 10198, 19978, 11603},
		{2568, 1, 17, 16399, 8399, 5577, 15977, 2901, 19138, 18972, 20140, 11198, 2296},
		{2568, 4, 14, 48, 12134, 5684, 20041, 3250, 20384, 19600, 19864, 8431, 2375},
		{2568, 4, 16, 164, 13584, 5727, 20181, 3268, 20368, 19612, 19858, 8367, 2379},
		{2568, 7, 25, 5906, 6666, 8931, 5215, 4628, 3482, 19896, 19539, 5186, 2601},
		{2569, 4, 13, 21574, 18827, 20319, 20471, 4984, 1198, 20253, 18706, 18451, 2627},
		{2569, 4, 16, 149, 21223, 20454, 20788, 4997, 1420, 20276, 18697, 18356, 2632},
		{2569, 10, 25, 11248, 191, 6716, 11067, 7249, 11851, 20327, 18086, 12248, 2903},
		{2700, 4, 17, 97, 6294, 12193, 20374, 5927, 863, 8839, 17742, 8240, 15199},
		{2700, 7, 17, 5328, 12980, 11567, 4572, 6754, 7471, 8899, 17452, 5345, 15138},
	}
	for _, r := range rows {
		for i, p := range positions(t, endOfDay(r[0]-543, r[1], r[2])) {
			if got := arcmin(p); got != r[3+i] {
				t.Errorf("%d-%d-%d %s %d, want %d", r[0], r[1], r[2], p.Body, got, r[3+i])
			}
		}
	}
}

// MyHora's natal page (myhora.com/calendar/astro-analysis.aspx) read on 24 December
// 2026 for invented moments in Thai standard time, so this also checks the clock and
// the interpolation inside the day.
func TestMyHoraMoments(t *testing.T) {
	rows := []struct {
		at   time.Time
		want [10]int
		// bodies that MyHora marks พ (พักร์, retrograde)
		retro []model.Body
	}{
		{time.Date(1936, 4, 14, 15, 30, 0, 0, thaiTime), [10]int{87, 16135, 947, 743, 14636, 20351, 19218, 15236, 5738, 861}, []model.Body{model.Jupiter}},
		{time.Date(1955, 8, 20, 4, 10, 0, 0, thaiTime), [10]int{7351, 8979, 7329, 8543, 6738, 7024, 11964, 14364, 18541, 5941}, nil},
		{time.Date(1971, 7, 25, 9, 45, 0, 0, thaiTime), [10]int{5868, 7890, 18160, 7361, 12850, 5185, 2167, 17463, 6255, 9899}, []model.Body{model.Mars, model.Jupiter}},
		{time.Date(2004, 6, 1, 21, 17, 0, 0, thaiTime), [10]int{2847, 12440, 4906, 2399, 8221, 4107, 4432, 902, 13302, 18676}, []model.Body{model.Venus}},
		// MyHora still marks Venus here, two days after our station; not compared.
		{time.Date(2049, 4, 16, 0, 10, 0, 0, thaiTime), [10]int{94, 9304, 2064, 873, 3736, 19940, 16075, 13585, 10339, 8567}, []model.Body{model.Uranus}},
	}
	for _, r := range rows {
		retro := map[model.Body]bool{model.Rahu: true, model.Ketu: true}
		for _, b := range r.retro {
			retro[b] = true
		}
		for i, p := range positions(t, r.at) {
			if got := arcmin(p); got != r.want[i] {
				t.Errorf("%s %s %d, want %d", r.at, p.Body, got, r.want[i])
			}
			if p.Retrograde != retro[p.Body] {
				t.Errorf("%s %s retrograde %v", r.at, p.Body, p.Retrograde)
			}
		}
	}
}

// Four more invented moments from the same MyHora page, read by the project's
// coordinator. Only Mercury's retrograde mark in April 2024 was noted, so only that
// flag is checked.
func TestMyHoraMomentsMore(t *testing.T) {
	rows := []struct {
		at   time.Time
		want [10]int
	}{
		{time.Date(1988, 3, 10, 6, 30, 0, 0, thaiTime), [10]int{19557, 13279, 15460, 18077, 414, 519, 14679, 19752, 7468, 14410}},
		{time.Date(1953, 7, 20, 14, 30, 0, 0, thaiTime), [10]int{5632, 12005, 5442, 4897, 3237, 2866, 10522, 16783, 21136, 5369}},
		{time.Date(2024, 4, 15, 10, 0, 0, 0, thaiTime), [10]int{87, 4990, 19429, 20426, 1584, 20737, 18951, 21023, 20029, 2123}},
		{time.Date(2024, 4, 15, 2, 50, 0, 0, thaiTime), [10]int{71, 4757, 19415, 20431, 1581, 20717, 18950, 21024, 20038, 2122}},
	}
	for _, r := range rows {
		for i, p := range positions(t, r.at) {
			if got := arcmin(p); got != r.want[i] {
				t.Errorf("%s %s %d, want %d", r.at, p.Body, got, r.want[i])
			}
			if p.Body == model.Mercury && r.at.Year() == 2024 && !p.Retrograde {
				t.Errorf("%s Mercury is not retrograde", r.at)
			}
		}
	}
}

// Swiss Ephemeris, Lahiri: the three moments of the old backend/tests/fixtures/
// known_charts.json, with Uranus added from pyswisseph 2.10.3. The limits are a
// little above the largest difference found from 1950 to 2050 (see the docs).
// Thai Ketu has no counterpart in the sky.
func TestAgainstModernAstronomy(t *testing.T) {
	limit := map[model.Body]float64{model.Sun: 1, model.Moon: 5, model.Mars: 9, model.Mercury: 25,
		model.Jupiter: 3.5, model.Venus: 14, model.Saturn: 7.5, model.Rahu: 1, model.Uranus: 10.5}
	none := math.NaN()
	rows := []struct {
		at   time.Time
		want [10]float64
	}{
		{time.Date(2000, 1, 1, 12, 0, 0, 0, time.UTC), [10]float64{256.52, 199.47, 304.11, 248.04, 1.40, 217.71, 16.54, 101.19, none, 290.96}},
		{time.Date(1980, 5, 15, 10, 30, 0, 0, time.UTC), [10]float64{31.15, 43.89, 129.97, 33.64, 127.21, 67.37, 146.66, 121.14, none, 209.93}},
		{time.Date(1969, 10, 2, 1, 42, 0, 0, time.UTC), [10]float64{165.26, 59.96, 253.39, 159.78, 171.28, 137.45, 14.06, 326.67, none, 161.25}},
	}
	for _, r := range rows {
		for i, p := range positions(t, r.at) {
			if math.IsNaN(r.want[i]) {
				continue
			}
			d := signed(p.Longitude - r.want[i])
			t.Logf("%s %-8s %+6.2f", r.at.Format("2006-01-02"), p.Body, d)
			if math.Abs(d) > limit[p.Body] {
				t.Errorf("%s %s differs by %.2f°", r.at.Format("2006-01-02"), p.Body, d)
			}
		}
	}
}

// maxStep is the largest move allowed in an hour or less, in arcminutes. The rules
// drop remainders, so even a slow planet flutters; Mars and Venus do it most, when
// close to the Earth, because their last divisor is then small.
var maxStep = map[model.Body]float64{model.Sun: 7, model.Moon: 45, model.Mars: 26, model.Mercury: 13,
	model.Jupiter: 4, model.Venus: 24, model.Saturn: 4, model.Rahu: 2, model.Ketu: 2, model.Uranus: 4}

func walk(t *testing.T, from time.Time, step time.Duration, n int) {
	t.Helper()
	prev := positions(t, from)
	for i := 1; i <= n; i++ {
		at := from.Add(time.Duration(i) * step)
		now := positions(t, at)
		for j, p := range now {
			if p.Longitude < 0 || p.Longitude >= 360 {
				t.Fatalf("%s %s longitude %v", at, p.Body, p.Longitude)
			}
			if d := math.Abs(signed(p.Longitude-prev[j].Longitude)) * 60; d > maxStep[p.Body]+1e-6 {
				t.Fatalf("%s %s jumped %.0f′ in %s", at, p.Body, d, step)
			}
		}
		prev = now
	}
}

func TestNoJumps(t *testing.T) {
	// Eight years, enough for every planet but Saturn and Uranus to pass all its
	// stations and all but those two and Jupiter to pass 0°.
	walk(t, time.Date(2022, 1, 1, 0, 0, 0, 0, time.UTC), time.Hour, 8*366*24)
	// Every hour is too coarse to see what happens exactly at midnight and at the
	// solar new year, so go through mid April minute by minute.
	for y := 1901; y <= 2061; y += 16 {
		walk(t, time.Date(y, 4, 14, 12, 0, 0, 0, time.UTC), time.Minute, 3*1440)
	}
	// One year in every ten over the whole range, day by day. Ten times the hourly
	// limit is ample except for the Moon.
	for y := MinYear; y <= MaxYear; y += 10 {
		prev := positions(t, time.Date(y, 1, 1, 0, 0, 0, 0, time.UTC))
		for d := 2; d <= 366; d++ {
			now := positions(t, time.Date(y, 1, d, 0, 0, 0, 0, time.UTC))
			for j, p := range now {
				limit := maxStep[p.Body]/6 + 2
				if p.Body == model.Moon {
					limit = 16
				}
				if moved := math.Abs(signed(p.Longitude - prev[j].Longitude)); moved > limit {
					t.Fatalf("%d day %d: %s moved %.2f° in a day", y, d, p.Body, moved)
				}
			}
			prev = now
		}
	}
}

// Speed must describe what the published positions really do.
func TestSpeed(t *testing.T) {
	const window = 5 // days
	turned := map[model.Body]int{}
	last := map[model.Body]bool{}
	for d := 0; d < 12*365; d++ {
		at := time.Date(2015, 1, 1, 0, 0, 0, 0, time.UTC).AddDate(0, 0, d)
		p := positions(t, at)
		a, b := positions(t, at.AddDate(0, 0, -window)), positions(t, at.AddDate(0, 0, window))
		for i := range p {
			if p[i].Retrograde != (p[i].Speed < 0) {
				t.Fatalf("%s %s speed %v, retrograde %v", at, p[i].Body, p[i].Speed, p[i].Retrograde)
			}
			if d > 0 && last[p[i].Body] != p[i].Retrograde {
				turned[p[i].Body]++
			}
			last[p[i].Body] = p[i].Retrograde
			var moved float64
			if p[i].Body == model.Moon { // passes half a circle in ten days
				c, e := positions(t, at.AddDate(0, 0, -1)), positions(t, at.AddDate(0, 0, 1))
				moved = signed(e[i].Longitude-c[i].Longitude) / 2
			} else {
				moved = signed(b[i].Longitude-a[i].Longitude) / (2 * window)
			}
			// Within a few days of a station the average is not the speed.
			if math.Abs(moved) > 0.25 && moved*p[i].Speed < 0 {
				t.Fatalf("%s %s moves %.3f°/day but speed is %.3f", at, p[i].Body, moved, p[i].Speed)
			}
			if tol := map[bool]float64{true: 0.9, false: 0.4}[p[i].Body == model.Mercury || p[i].Body == model.Moon]; math.Abs(moved-p[i].Speed) > tol {
				t.Fatalf("%s %s moves %.3f°/day but speed is %.3f", at, p[i].Body, moved, p[i].Speed)
			}
		}
	}
	for _, b := range []model.Body{model.Sun, model.Moon, model.Rahu, model.Ketu} {
		if turned[b] != 0 {
			t.Errorf("%s changed direction %d times", b, turned[b])
		}
	}
	for _, b := range []model.Body{model.Mars, model.Mercury, model.Jupiter, model.Venus, model.Saturn, model.Uranus} {
		if turned[b] == 0 {
			t.Errorf("%s was never retrograde", b)
		}
	}
}

// Retrograde periods printed by MyHora ("ดาวโคจรวิปริต"), as transcribed in
// github.com/Lucifer-911GT/suriyayatra (test/retrograde-data.ts). Checked in the
// middle and ten days outside; the stations themselves differ by a few days.
func TestRetrogradePeriods(t *testing.T) {
	rows := []struct {
		i        int
		from, to time.Time
	}{
		{3, endOfDay(1957, 4, 19), endOfDay(1957, 5, 8)},
		{3, endOfDay(1957, 8, 15), endOfDay(1957, 9, 3)},
		{4, endOfDay(1957, 1, 15), endOfDay(1957, 5, 26)},
		{2, endOfDay(1907, 6, 7), endOfDay(1907, 8, 16)},
		{2, endOfDay(2020, 9, 15), endOfDay(2020, 11, 23)},
		{2, endOfDay(2024, 11, 29), endOfDay(2025, 3, 13)},
		{6, endOfDay(1907, 7, 11), endOfDay(1907, 11, 13)},
		{9, endOfDay(1907, 4, 26), endOfDay(1907, 8, 26)},
	}
	for _, r := range rows {
		mid := r.from.Add(r.to.Sub(r.from) / 2)
		if p := positions(t, mid)[r.i]; !p.Retrograde {
			t.Errorf("%s is not retrograde on %s", p.Body, mid)
		}
		for _, at := range []time.Time{r.from.AddDate(0, 0, -10), r.to.AddDate(0, 0, 10)} {
			if p := positions(t, at)[r.i]; p.Retrograde {
				t.Errorf("%s is retrograde on %s", p.Body, at)
			}
		}
	}
}
