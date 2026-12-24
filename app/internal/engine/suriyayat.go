package engine

import "math"

// This file is the Suriyayat (สุริยยาตร์) and Manat (มานัตต์) arithmetic.
// Longitudes are arcminutes (ลิปดา) from 0° Aries of the system's own zodiac;
// there is no ayanamsa step. Sources, by the short names used in comments:
//
//	RK    ตำราโหราศาสตร์ภาคคำนวณ แบบรัตนโกสินทร์ (printed 2472 BE), scanned at
//	      https://www.astroneemo.net/articles/1350.html
//	SIRA  ผ่าคัมภีร์พระสุริยยาตร์และพระมานัตต์, parts 4, 7-11,
//	      http://www.rungnapa-astro.com/Suriyayatra/Suriya-11-1.php
//	THN   https://thanan4astro.blogspot.com/2015/02/blog-post_11.html
//
// RK counts years from the Rattanakosin era and the others from Chula Sakarat.
// The tests show that both sets of constants give the same mean longitudes.

const (
	circle   = 21600.0 // arcminutes in 12 signs
	half     = 10800.0
	quarter  = 5400.0
	sign     = 1800.0
	daySecs  = 86400.0
	yearKam  = 292207.0 // kammatchaphon in one solar year (THN step 2)
	dayKam   = 800.0    // kammatchaphon in one day
	newYear  = 373.0    // kammatchaphon offset of the CS epoch (THN step 2)
	epochJDN = 1954167  // Julian day number of horakhun 0
)

// rounding turns the exact rational arithmetic into the printed one. The
// traditional rules drop the remainder of every division; that is `traditional`.
// `smooth` keeps the remainders. It is used only to measure speed, because the
// dropped remainders make the traditional longitudes flutter by a few arcminutes.
type rounding func(float64) float64

func traditional(x float64) float64 { return math.Floor(x) }
func smooth(x float64) float64      { return x }

func (r rounding) isSmooth() bool { return r(0.5) == 0.5 }

// nearest is อัฑฒาธิกรรม: 30 sixtieths or more round up (RK p.19).
func (r rounding) nearest(x float64) float64 {
	if r.isSmooth() {
		return x
	}
	return math.Floor(x + 0.5)
}

func mod(x, m float64) float64 {
	x = math.Mod(x, m)
	if x < 0 {
		x += m
	}
	if x >= m { // -tiny + m can round to m
		x = 0
	}
	return x
}

// clock is a moment on the Suriyayat clock: the horakhun of the civil day and
// the seconds since the midnight that began it (RK p.2: time is counted from
// 24 นาฬิกา, midnight).
type clock struct {
	horakhun float64
	seconds  float64
}

// kammat is the kammatchaphon (กัมมัชพล) counted without a break from the CS
// epoch, 800 to the day. Its remainder by 292207 is กัมมัชพลกำเนิด.
func kammat(r rounding, c clock) float64 {
	return dayKam*(c.horakhun-1) - newYear + r(c.seconds*dayKam/daySecs)
}

// meanSun is มัธยมพระอาทิตย์ for a total kammatchaphon: ÷24350 signs, ÷811
// degrees, ÷14 minutes, less 3′ (RK p.4-5, SIRA 8, THN). It is not reduced to
// 0-21600, so that the years can be added to it without a break.
func meanSun(r rounding, total float64) float64 {
	k := mod(total, yearKam)
	if r.isSmooth() { // the same year length without the staged division
		return k*circle/yearKam - 3
	}
	s := math.Floor(k / 24350)
	k -= s * 24350
	d := math.Floor(k / 811)
	k -= d * 811
	return s*sign + d*60 + math.Floor(k/14) - 3
}

// power is กำลังพระมานัตต์: whole solar years since CS 610 in arcminutes plus
// มัธยมรวิ, the mean Sun less 23′ (SIRA 10, THN).
func power(r rounding, c clock) float64 {
	k := kammat(r, c)
	return (math.Floor(k/yearKam)-610)*circle + meanSun(r, k) - 23
}

// quadrant splits an anomaly into ภุช (bhuja) and โกฏิ (koti), the arcs to the
// apse line and to its perpendicular, with their signs (RK p.17-18).
func quadrant(anomaly float64) (bhuja, koti, bhujaSign, kotiSign float64) {
	a := mod(anomaly, circle)
	switch {
	case a < quarter:
		return a, quarter - a, -1, 1
	case a < half:
		return half - a, a - quarter, -1, -1
	case a < half+quarter:
		return a - half, half + quarter - a, 1, -1
	default:
		return circle - a, a - half - quarter, 1, 1
	}
}

// ฉายา of the Sun and the Moon, arcminutes for every 15° (RK p.6-7 and 10-11,
// SIRA 8-9).
var (
	sunChaya  = [7]float64{0, 35, 67, 94, 116, 129, 134}
	moonChaya = [7]float64{0, 77, 148, 209, 256, 286, 296}
)

func luminary(r rounding, mean, apogee float64, chaya *[7]float64) float64 {
	bhuja, _, s, _ := quadrant(mean - apogee)
	i := int(bhuja / 900)
	phala := chaya[6]
	if i < 6 {
		phala = chaya[i] + r((bhuja-float64(i)*900)*(chaya[i+1]-chaya[i])/900)
	}
	return mod(mean+s*phala, circle)
}

// trueSun: apogee at 2 signs 20 degrees (RK p.5).
func trueSun(r rounding, c clock) float64 {
	return luminary(r, meanSun(r, kammat(r, c)), 4800, &sunChaya)
}

// trueMoon (RK p.8-10, SIRA 9). 703 units of 692 to the tithi pass each day;
// the mean Moon is the mean Sun plus 12° for every tithi plus the avoman part.
// The apogee comes from uccaphon, 3232 days to the revolution.
func trueMoon(r rounding, c clock) float64 {
	d := c.horakhun - 1
	n := mod(d*703+650+r(c.seconds*703/daySecs), 30*692)
	tithi := math.Floor(n / 692)
	avoman := n - tithi*692
	mean := tithi*720 + avoman + r(avoman/25) - 40 + meanSun(r, kammat(r, c))
	apogee := r((mod(d-621, 3232)*daySecs+c.seconds)*circle/(3232*daySecs)) + 2
	return luminary(r, mean, apogee, &moonChaya)
}

// planet holds the constants of one of the six มานัตต์ planets.
type planet struct {
	mean  func(r rounding, s float64) float64 // มัธยม from the power
	apse  float64                             // เกณฑ์อุจจนีย์ taken away for the manda anomaly
	chet  float64                             // เฉท, the manda divisor
	num   float64                             // พยาสน์ = manda divisor × num ÷ den,
	den   float64                             // or the constant num when den is 0
	inner bool                                // Mercury and Venus start from มัธยมรวิ
}

// Mean motions and epoch longitudes: RK p.14-16 (all seven), SIRA 11-1 (Mars).
// Apses: RK p.17 and SIRA 10. Divisors: RK p.20. พยาสน์: RK p.22-23, SIRA 11-2.
var (
	mars = planet{func(r rounding, s float64) float64 {
		return r(s/2) + r(s*16/505) + 5420
	}, 7620, 45 * 60, 4, 15, false}
	mercury = planet{func(r rounding, s float64) float64 {
		return s*4 + r(s*7/46) + 10642
	}, 13200, 100 * 60, 21 * 60, 0, true}
	jupiter = planet{func(r rounding, s float64) float64 {
		return r(s/12) + r(s/1032) + 14297
	}, 10320, 92 * 60, 3, 7, false}
	venus = planet{func(r rounding, s float64) float64 {
		return r(s*10/6) - r(s*10/243) + 10944
	}, 4800, 320 * 60, 11 * 60, 0, true}
	saturn = planet{func(r rounding, s float64) float64 {
		return r(s/30) + r(s*6/10000) + 11944
	}, 14820, 63 * 60, 7, 6, false}
	uranus = planet{func(r rounding, s float64) float64 {
		return r(s/84) + r(s/7224) + 16277
	}, 7440, 644 * 60, 21, 49, false}
)

// shadow turns an arc of 0-90° into มนทภุช or มนทโกฏิ, in sixtieths of an
// arcminute: ×8 in the first sign, 4 signs and ×6 in the second, 7 signs and ×2
// in the third, then one sixtieth more for the เงา (RK p.18-19, SIRA 2.2).
func shadow(r rounding, arc float64) float64 {
	var v float64
	switch {
	case arc < sign:
		v = arc * 8
	case arc < 2*sign:
		v = 4*3600 + (arc-sign)*6
	default:
		v = 7*3600 + (arc-2*sign)*2
	}
	return v + r(v/60)
}

// trueLongitude applies the two corrections, มนทผล then มหาผล (RK p.17-24,
// SIRA 11-1 and 11-2).
func (p planet) trueLongitude(r rounding, c clock) float64 {
	s := power(r, c)
	ravi := mod(s, circle)
	mean := mod(p.mean(r, s), circle)
	base, against := mean, ravi
	if p.inner {
		base, against = ravi, mean
	}

	bhuja, koti, bs, ks := quadrant(base - p.apse)
	divisor := p.chet + ks*r(r.nearest(shadow(r, koti)/60)/2)
	first := base + bs*r(shadow(r, bhuja)*60/divisor)

	bhuja, koti, bs, ks = quadrant(first - against)
	sb := shadow(r, bhuja)
	payat := p.num
	if p.den != 0 {
		payat = r(divisor * p.num / p.den)
	}
	divisor = r(r.nearest(sb/60)/3) + payat + ks*r.nearest(shadow(r, koti)/60)
	return mod(first+bs*r(sb*60/divisor), circle)
}

// trueRahu: 8 signs 12 degrees 30 minutes less its mean motion (RK p.14-15, 24).
func trueRahu(r rounding, c clock) float64 {
	s := power(r, c)
	return mod(15150-r(s/20)-r(s/265), circle)
}

// trueKetu is เกตุไทย: one backward revolution in 679 days (RK p.25).
func trueKetu(r rounding, c clock) float64 {
	n := mod(c.horakhun-1-344, 679)*daySecs + c.seconds
	return mod(-r(n*circle/(679*daySecs)), circle)
}
