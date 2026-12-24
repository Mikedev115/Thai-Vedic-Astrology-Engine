package engine

import (
	"fmt"
	"math"
	"time"
)

const rad = math.Pi / 180

// maxLagnaLat keeps away from the poles, where no point of the ecliptic rises.
const maxLagnaLat = 89

// Lagna returns the sidereal longitude of the ascendant in degrees, Lahiri
// ayanamsa, 0 <= x < 360. East longitudes are positive. Inside the polar circles
// it is the point of the ecliptic on the eastern horizon.
func Lagna(t time.Time, lat, lon float64) (float64, error) {
	if err := checkYear(t); err != nil {
		return 0, err
	}
	if err := checkPlace(lat, lon); err != nil {
		return 0, err
	}
	if math.Abs(lat) > maxLagnaLat {
		return 0, fmt.Errorf("%w: there is no ascendant at latitude %g", ErrPlace, lat)
	}

	s := skyOf(t, lon)
	sinE, cosE := math.Sincos(s.eps)
	sinT, cosT := math.Sincos(s.theta)
	// Meeus, chapter 14: the ecliptic point on the horizon.
	y, x := cosT, -(sinT*cosE + math.Tan(lat*rad)*sinE)
	if y*cosE*cosT-x*sinT < 0 { // on the western side; only inside a polar circle
		y, x = -y, -x
	}
	// The ayanamsa is measured from the mean equinox, so nutation comes off.
	return mod(math.Atan2(y, x)/rad-s.dpsi-lahiri(s.T), 360), nil
}

// daysOf counts the days from J2000.0. UTC stands in for UT1 (they differ by less
// than a second, 0.004°) and for TT in the slow terms.
func daysOf(t time.Time) float64 {
	return float64(t.Unix()-946728000)/86400 + float64(t.Nanosecond())/86400e9
}

// sky is how the ecliptic stands over one meridian.
type sky struct {
	T     float64 // Julian centuries from J2000.0
	theta float64 // local apparent sidereal time, radians
	eps   float64 // true obliquity, radians
	dpsi  float64 // nutation in longitude, degrees
}

func skyOf(t time.Time, lon float64) sky {
	days := daysOf(t)
	T := days / 36525
	dpsi, deps := nutation(T)
	// Mean obliquity, IAU 2006 (Capitaine et al. 2003).
	eps := ((84381.406-46.836769*T-0.0001831*T*T+0.0020034*T*T*T)/3600 + deps) * rad
	// Greenwich mean sidereal time (Meeus, Astronomical Algorithms, eq. 12.4)
	// plus the equation of the equinoxes.
	gmst := 280.46061837 + 360.98564736629*days + 0.000387933*T*T - T*T*T/38710000
	return sky{T, mod(gmst+dpsi*math.Cos(eps)+lon, 360) * rad, eps, dpsi}
}

// lahiri is the mean Lahiri (Chitrapaksha) ayanamsa in degrees: its value at
// J2000.0 in the Swiss Ephemeris, 23.857092°, carried by the IAU 2006 general
// precession in longitude (Capitaine et al. 2003).
func lahiri(T float64) float64 {
	return 23.857092 + (5028.796195*T+1.1054348*T*T)/3600
}

// nutation returns the nutation in longitude and obliquity in degrees, from the
// four largest terms (Meeus, chapter 22; good to 0.5″).
func nutation(T float64) (dpsi, deps float64) {
	node := (125.04452 - 1934.136261*T) * rad
	sun := 2 * (280.4665 + 36000.7698*T) * rad
	moon := 2 * (218.3165 + 481267.8813*T) * rad
	dpsi = -17.20*math.Sin(node) - 1.32*math.Sin(sun) - 0.23*math.Sin(moon) + 0.21*math.Sin(2*node)
	deps = 9.20*math.Cos(node) + 0.57*math.Cos(sun) + 0.10*math.Cos(moon) - 0.09*math.Cos(2*node)
	return dpsi / 3600, deps / 3600
}
