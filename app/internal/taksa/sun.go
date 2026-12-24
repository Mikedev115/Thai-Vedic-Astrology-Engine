package taksa

import (
	"errors"
	"fmt"
	"math"
	"time"
)

// ErrNoSunEvent is returned when the sun does not cross the horizon that day.
var ErrNoSunEvent = errors.New("taksa: the sun does not rise or set at this place on this date")

// horizonZenith is the zenith distance of the sun's centre at sunrise and
// sunset: 90° + 34' of refraction + 16' for the radius of the disc.
const horizonZenith = 90.833

// Sunrise returns the sunrise on the calendar date of date, in its timezone.
// Latitude is positive north and longitude positive east.
func Sunrise(date time.Time, lat, lon float64) (time.Time, error) {
	return sunEvent(date, lat, lon, -1)
}

// Sunset returns the sunset on the calendar date of date, in its timezone.
func Sunset(date time.Time, lat, lon float64) (time.Time, error) {
	return sunEvent(date, lat, lon, 1)
}

// sunEvent finds the crossing before (side -1) or after (side +1) solar noon.
func sunEvent(date time.Time, lat, lon float64, side float64) (time.Time, error) {
	if !(lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180) { // also rejects NaN
		return time.Time{}, fmt.Errorf("taksa: invalid coordinates %v, %v", lat, lon)
	}
	// Start from clock noon, so the result belongs to the local calendar date
	// even where the timezone is far from the longitude.
	clockNoon := atHour(date, 12)
	t := clockNoon
	for range 4 { // each pass uses the sun's position at the last estimate
		decl, eqTime := sunPosition(t)
		cosH := (cosDeg(horizonZenith) - sinDeg(lat)*sinDeg(decl)) / (cosDeg(lat) * cosDeg(decl))
		if math.IsNaN(cosH) || cosH < -1 || cosH > 1 {
			return time.Time{}, fmt.Errorf("%w (latitude %.2f, %s)", ErrNoSunEvent, lat, date.Format("2006-01-02"))
		}
		utc := clockNoon.UTC()
		solar := float64(utc.Hour()*60+utc.Minute()) + float64(utc.Second())/60 + eqTime + 4*lon // minutes
		fromNoon := math.Mod(math.Mod(solar, 1440)+1440, 1440) - 720                             // -720..720
		halfDay := math.Acos(cosH) * 180 / math.Pi * 4
		minutes := side*halfDay - fromNoon
		t = clockNoon.Add(time.Duration(minutes * float64(time.Minute)))
	}
	return t.Round(time.Second), nil
}

// sunPosition returns the sun's declination in degrees and the equation of
// time in minutes. Source: the NOAA solar calculator, after Jean Meeus,
// Astronomical Algorithms, https://gml.noaa.gov/grad/solcalc/calcdetails.html
func sunPosition(t time.Time) (decl, eqTime float64) {
	jd := float64(t.Unix())/86400 + 2440587.5
	c := (jd - 2451545) / 36525

	l0 := math.Mod(280.46646+c*(36000.76983+c*0.0003032), 360)
	m := 357.52911 + c*(35999.05029-0.0001537*c)
	ecc := 0.016708634 - c*(0.000042037+0.0000001267*c)
	center := sinDeg(m)*(1.914602-c*(0.004817+0.000014*c)) +
		sinDeg(2*m)*(0.019993-0.000101*c) + sinDeg(3*m)*0.000289
	omega := 125.04 - 1934.136*c
	lambda := l0 + center - 0.00569 - 0.00478*sinDeg(omega)
	obliquity := 23 + (26+(21.448-c*(46.815+c*(0.00059-c*0.001813)))/60)/60 + 0.00256*cosDeg(omega)

	decl = math.Asin(sinDeg(obliquity)*sinDeg(lambda)) * 180 / math.Pi
	y := math.Pow(math.Tan(obliquity/2*math.Pi/180), 2)
	eqTime = 4 * 180 / math.Pi * (y*sinDeg(2*l0) - 2*ecc*sinDeg(m) + 4*ecc*y*sinDeg(m)*cosDeg(2*l0) -
		0.5*y*y*sinDeg(4*l0) - 1.25*ecc*ecc*sinDeg(2*m))
	return decl, eqTime
}

func sinDeg(x float64) float64 { return math.Sin(x * math.Pi / 180) }
func cosDeg(x float64) float64 { return math.Cos(x * math.Pi / 180) }
