package engine

import (
	_ "embed"
	"fmt"
	"math"
	"strconv"
	"strings"
	"sync"
	"time"

	"aetoxastro/internal/model"
)

// Suriyayat has no rule for Neptune, Pluto and the tenth lagna (ทศมลัคนา), so
// they are astronomical, in the same Lahiri zodiac as the lagna. Neptune and
// Pluto come from a table of JPL positions. See docs/calculation-engine.md.

//go:embed outer.tsv
var outerTable string

const (
	outerFirst = 2303000.5 // Julian day of the first row
	outerStep  = 500.0     // days between rows
	outerNodes = 6         // rows used by one interpolation
	lightDay   = 173.1446  // astronomical units that light travels in a day
	aberration = 20.4955 / 3600
)

type vector [3]float64

// outerRows holds Neptune and Pluto, in this order, for every row of the table.
var outerRows = sync.OnceValue(func() [][2]vector {
	var out [][2]vector
	for line := range strings.Lines(outerTable) {
		if strings.HasPrefix(line, "#") {
			continue
		}
		var row [2]vector
		for i, field := range strings.Fields(line) {
			n, err := strconv.Atoi(field)
			if err != nil { // the table is part of the program; a test reads all of it
				panic(fmt.Sprintf("engine: outer.tsv: %v", err))
			}
			row[i/3][i%3] = float64(n) / 1e6
		}
		out = append(out, row)
	}
	return out
})

// outerAt interpolates the table (Lagrange) at a Julian day.
func outerAt(planet int, jd float64) vector {
	rows := outerRows()
	x := (jd - outerFirst) / outerStep
	first := min(max(int(math.Floor(x))-outerNodes/2+1, 0), len(rows)-outerNodes)
	var out vector
	for i := range outerNodes {
		weight := 1.0
		for j := range outerNodes {
			if i != j {
				weight *= (x - float64(first+j)) / float64(i-j)
			}
		}
		for k := range out {
			out[k] += weight * rows[first+i][planet][k]
		}
	}
	return out
}

// earthAt is the Earth seen from the Sun, in the frame of the table: the
// Earth-Moon barycentre of Standish, "Approximate Positions of the Planets"
// (JPL), table 2a. Its error moves Neptune and Pluto by about an arcsecond.
func earthAt(T float64) vector {
	a, e := 1.00000018, 0.01673163-0.00003661*T
	incl := (-0.00054346 - 0.01337178*T) * rad
	long := 100.46691572 + 35999.37306329*T
	peri := 102.93005885 + 0.31795260*T
	node := (-5.11260389 - 0.24123856*T) * rad
	M := (mod(long-peri+180, 360) - 180) * rad
	E := M
	for range 8 {
		E -= (E - e*math.Sin(E) - M) / (1 - e*math.Cos(E))
	}
	x, y := a*(math.Cos(E)-e), a*math.Sqrt(1-e*e)*math.Sin(E)
	sinW, cosW := math.Sincos(peri*rad - node)
	sinN, cosN := math.Sincos(node)
	sinI, cosI := math.Sincos(incl)
	u, v := x*cosW-y*sinW, x*sinW+y*cosW
	return vector{u*cosN - v*sinN*cosI, u*sinN + v*cosN*cosI, v * sinI}
}

// outerLongitude is the apparent sidereal longitude of Neptune (0) or Pluto (1).
func outerLongitude(planet int, days float64) float64 {
	T := days / 36525
	earth := earthAt(T)
	var d vector
	light := 0.0
	for range 3 {
		p := outerAt(planet, 2451545+days-light)
		for k := range d {
			d[k] = p[k] - earth[k]
		}
		light = math.Sqrt(d[0]*d[0]+d[1]*d[1]+d[2]*d[2]) / lightDay
	}
	lon := math.Atan2(d[1], d[0])
	lat := math.Atan2(d[2], math.Hypot(d[0], d[1]))
	sun := math.Atan2(-earth[1], -earth[0])
	lon -= aberration * rad * math.Cos(sun-lon) / math.Cos(lat)

	// From the ecliptic of J2000 to the mean one of the date (Meeus, chapter 21).
	eta := (47.0029*T - 0.03302*T*T + 0.00006*T*T*T) / 3600 * rad
	node := (174.876384 - (869.8089*T-0.03536*T*T)/3600) * rad
	moved := (5029.0966*T + 1.11113*T*T - 0.000006*T*T*T) / 3600
	a := math.Cos(eta)*math.Cos(lat)*math.Sin(node-lon) - math.Sin(eta)*math.Sin(lat)
	b := math.Cos(lat) * math.Cos(node-lon)
	return mod(moved+(node-math.Atan2(a, b))/rad-lahiri(T), 360)
}

// Extras returns Neptune, Pluto and the tenth lagna in model.Extras order.
func Extras(t time.Time, lat, lon float64) ([]model.Position, error) {
	if err := checkYear(t); err != nil {
		return nil, err
	}
	if err := checkPlace(lat, lon); err != nil {
		return nil, err
	}
	days := daysOf(t)
	out := make([]model.Position, 0, len(model.Extras))
	for i, b := range []model.Body{model.Neptune, model.Pluto} {
		speed := mod(outerLongitude(i, days+0.5)-outerLongitude(i, days-0.5)+180, 360) - 180
		out = append(out, model.Position{Body: b, Longitude: outerLongitude(i, days), Speed: speed, Retrograde: speed < 0})
	}
	// The tenth lagna is the point of the ecliptic on the meridian (Meeus,
	// chapter 14). It does not depend on the latitude.
	s := skyOf(t, lon)
	mc := math.Atan2(math.Sin(s.theta), math.Cos(s.theta)*math.Cos(s.eps))/rad - s.dpsi - lahiri(s.T)
	return append(out, model.Position{Body: model.Tenth, Longitude: mod(mc, 360)}), nil
}
