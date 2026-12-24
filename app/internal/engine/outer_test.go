package engine

import (
	"errors"
	"math"
	"testing"
	"time"

	"aetoxastro/internal/model"
)

// Apparent ecliptic longitudes of the date, seen from the centre of the Earth,
// from JPL Horizons (quantity 31, targets 8 and 9): Julian day, Neptune, Pluto.
// These moments are not rows of outer.tsv.
var horizons = [][3]float64{
	{2305500.75, 146.4140794, 21.7063008},
	{2312912.12, 189.0363997, 42.7514159},
	{2320323.49, 233.2600273, 62.2743635},
	{2327734.86, 279.0445479, 80.7361403},
	{2335146.23, 325.0485095, 102.7491542},
	{2342557.60, 9.8309452, 132.6132947},
	{2349968.97, 53.3725570, 173.3349122},
	{2357380.34, 97.0585724, 223.8386757},
	{2364791.71, 142.1178749, 270.3554556},
	{2372203.08, 188.0785111, 306.0558297},
	{2379614.45, 233.4911346, 335.7423267},
	{2387025.82, 277.1982971, 1.5756525},
	{2394437.19, 319.7942951, 22.7925532},
	{2401848.56, 3.3141952, 40.7374158},
	{2409259.93, 49.1272194, 59.5425429},
	{2416671.30, 96.0948634, 80.8248586},
	{2424082.67, 142.3059506, 103.5395220},
	{2431494.04, 186.1725519, 128.8915038},
	{2438905.41, 228.2281715, 163.6793533},
	{2446316.78, 270.8515405, 212.8413773},
	{2453728.15, 315.7199142, 264.5810771},
	{2461139.52, 2.5019765, 305.3325062},
	{2468550.89, 49.1372259, 334.9726291},
	{2475962.26, 94.0214531, 358.1333991},
	{2483373.63, 136.9080024, 19.9041855},
	{2490785.00, 179.8579085, 41.3784794},
	{2498196.37, 224.3583046, 60.8112794},
	{2505607.74, 270.1370673, 78.6622016},
	{2513019.11, 315.7521179, 99.3249674},
	{2520430.48, 0.0750807, 126.2684513},
	{2527841.85, 43.4805368, 161.5238374},
	{2535253.22, 87.5173537, 207.4812334},
	{2542664.59, 133.0568337, 257.0523427},
	{2550075.96, 179.1885638, 297.8460954},
	{2557487.33, 224.4239920, 330.8065912},
	{2564898.70, 267.6895240, 358.4457634},
	{2572310.07, 310.0297333, 20.6347422},
	{2579721.44, 353.6075113, 39.0694519},
	{2587132.81, 39.6627707, 57.9874619},
	{2594544.18, 86.8366426, 78.8080326},
}

func TestOuterPlanetsAgainstHorizons(t *testing.T) {
	const limit = 10.0 / 3600
	worst := [2]float64{}
	for _, h := range horizons {
		days := h[0] - 2451545
		T := days / 36525
		dpsi, _ := nutation(T)
		for i := range worst {
			got := outerLongitude(i, days) + lahiri(T) + dpsi
			off := math.Abs(mod(got-h[i+1]+180, 360) - 180)
			worst[i] = max(worst[i], off)
			if off > limit {
				t.Errorf("JD %v planet %d: %.5f, Horizons %.5f", h[0], i, mod(got, 360), h[i+1])
			}
		}
	}
	t.Logf("largest difference: Neptune %.1f″, Pluto %.1f″", worst[0]*3600, worst[1]*3600)
}

func TestOuterTableCoversTheYears(t *testing.T) {
	first := daysOf(time.Date(MinYear-1, 12, 30, 0, 0, 0, 0, time.UTC)) + 2451545
	last := daysOf(time.Date(MaxYear+1, 1, 3, 0, 0, 0, 0, time.UTC)) + 2451545
	end := outerFirst + outerStep*float64(len(outerRows())-1)
	if margin := outerStep * outerNodes / 2; first < outerFirst+margin || last > end-margin {
		t.Errorf("the table runs from %v to %v, the years from %v to %v", outerFirst, end, first, last)
	}
}

func TestExtras(t *testing.T) {
	at := time.Date(2000, 1, 1, 12, 0, 0, 0, time.UTC)
	got, err := Extras(at, 13.75, 100.5)
	if err != nil || len(got) != len(model.Extras) {
		t.Fatalf("%v, %v", got, err)
	}
	for i, b := range model.Extras {
		if got[i].Body != b || !(got[i].Longitude >= 0 && got[i].Longitude < 360) || got[i].Retrograde != (got[i].Speed < 0) {
			t.Errorf("%d: %+v", i, got[i])
		}
	}
	for lon := -180.0; lon < 180; lon += 7 {
		s := skyOf(at, lon)
		e, err := Extras(at, 0, lon)
		if err != nil {
			t.Fatal(err)
		}
		// The point on the meridian has the right ascension of the sidereal time.
		l := (e[2].Longitude + lahiri(s.T) + s.dpsi) * rad
		ra := math.Atan2(math.Sin(l)*math.Cos(s.eps), math.Cos(l))
		if off := math.Remainder(ra-s.theta, 2*math.Pi); math.Abs(off) > 1e-9 {
			t.Errorf("longitude %v: right ascension %v, sidereal time %v", lon, ra, s.theta)
		}
	}
	if _, err := Extras(at.AddDate(500, 0, 0), 0, 0); !errors.Is(err, ErrRange) {
		t.Errorf("year 2500: %v", err)
	}
	if _, err := Extras(at, 95, 0); !errors.Is(err, ErrPlace) {
		t.Errorf("latitude 95: %v", err)
	}
}
