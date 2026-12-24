# Calculation engine: planets and lagna

Code: `app/internal/engine`. Standard library only.

| Function | Result |
| --- | --- |
| `Moment(BirthData)` | Local birth time to UTC, with errors `ErrDate`, `ErrNoSuchTime`, `ErrTimezone`, `ErrPlace`, `ErrRange` |
| `Positions(time)` | Ten bodies in `model.Planets` order, by the Suriyayat rules |
| `Lagna(time, lat, lon)` | Ascendant, Lahiri ayanamsa |
| `Extras(time, lat, lon)` | Neptune, Pluto and the tenth lagna, astronomical, Lahiri ayanamsa |

Years 1600 to 2400 CE are accepted (Gregorian calendar). This also catches a Buddhist year typed by mistake.

## Sources

| Name | What it gives |
| --- | --- |
| **RK**: [ตำราโหราศาสตร์ภาคคำนวณ แบบรัตนโกสินทร์](https://www.astroneemo.net/articles/1350.html), printed 2472 BE, scan of the Thammasat University copy | The full method for all ten bodies, Uranus and Thai Ketu included. Main source. Uses the Rattanakosin era |
| **SIRA**: ผ่าคัมภีร์พระสุริยยาตร์และพระมานัตต์, parts [04](http://www.rungnapa-astro.com/Suriyayatra/Suriya-04.php), [07](http://www.rungnapa-astro.com/Suriyayatra/Suriya-07.php), [08](http://www.rungnapa-astro.com/Suriyayatra/Suriya-08.php), [09](http://www.rungnapa-astro.com/Suriyayatra/Suriya-09.php), [10](http://www.rungnapa-astro.com/Suriyayatra/Suriya-10.php), [11-1](http://www.rungnapa-astro.com/Suriyayatra/Suriya-11-1.php), [11-2](http://www.rungnapa-astro.com/Suriyayatra/Suriya-11-2.php) | Sun, Moon and Mars step by step, with the rounding of each step and a worked example. Apses of all six planets. Uses Chula Sakarat |
| **THN**: [thanan4astro](https://thanan4astro.blogspot.com/2015/02/blog-post_11.html) | Year and day numbers, mean Sun, mean Moon, planetary power |
| [AstroNeemo parts 2](https://www.astroneemo.net/articles/1177.html), [7](https://www.astroneemo.net/articles/1182.html), [10](https://www.astroneemo.net/articles/1185.html) | The ฉายา tables, printed |
| [hippohoro](http://hippohoro.blogspot.com/2014/06/blog-post_13.html) | Worked example of the day numbers |
| Open-source code: [suriyayatra](https://github.com/Lucifer-911GT/suriyayatra), [thai-astrology](https://github.com/kongesque/thai-astrology), [suriyayat-ephemeris-engine](https://github.com/webstatic/suriyayat-ephemeris-engine) | The CS epoch longitudes of Mercury, Jupiter, Venus, Saturn, Rahu and Uranus, and the epoch of Ketu. Read for constants; no code was copied |
| [MyHora](https://myhora.com/calendar/astro-suriyayas.aspx) | Published almanac values to test against |

The CS epochs in the open-source code and the Rattanakosin epochs in RK are different numbers for the same thing. Shifting one by 534 solar years gives the other, so each confirms the other. `TestRattanakosinConstants` does this for all seven bodies that use the planetary power. Three figures are unclear in the RK scan (noted in the test); they affect one arcminute at most.

Not reached: J. C. Eade, *Southeast Asian Ephemeris*, and Gislén and Eade in JAHH 22 (2019) 458. Their text could not be opened, so nothing here relies on them.

## Clock

- The Suriyayat day starts at **midnight**. RK page 2 says to count from 24 นาฬิกา.
- The clock is **UTC+6:42**, Bangkok mean time. MyHora states this for its almanac, and its values agree with it at every time of day tested. Thai standard time minus 18 minutes gives the same clock.
- A birth abroad is converted to UTC with the IANA zone and then read on this same clock. The same instant therefore has the same planets everywhere.
- Inside the day, time enters in whole units, remainder dropped: 800 kammatchaphon and 703 avoman to the day. The Moon's apogee and Ketu move by the second.
- Bangkok clocks ran at UTC+6:42:04 until 1 April 1920. The IANA data handles that. The 4 seconds left over have no visible effect.
- Clock times skipped by a change of clocks give `ErrNoSuchTime`. For clock times that happen twice, the first is used.

## Rules

Longitudes are whole arcminutes in the zodiac of the system itself. There is no ayanamsa step. ⌊ ⌋ drops the remainder.

- Total kammatchaphon K = 800 × (horakhun − 1) − 373 + the part of the day. Horakhun = Julian day number − 1954167. The solar year is 292207 units, so เถลิงศก falls out of the count.
- **Mean Sun**: K within the year ÷ 24350 = signs, ÷ 811 = degrees, ÷ 14 = minutes, less 3′. **True Sun**: apogee 80°, ฉายา 35 67 94 116 129 134.
- **Moon**: 703 avoman a day, 692 to the tithi, 12° to the tithi, plus avoman + ⌊avoman ÷ 25⌋ − 40′ + mean Sun. Apogee in 3232 days, plus 2′. ฉายา 77 148 209 256 286 296.
- **Planetary power** S = (solar years since CS 610) × 21600 + mean Sun − 23′.

| Body | Mean longitude | Apse | First divisor (เฉท) | พยาสน์ |
| --- | --- | --- | --- | --- |
| Mars | ⌊S/2⌋ + ⌊16S/505⌋ + 5420 | 4s 7° | 45 | × 4/15 |
| Mercury | 4S + ⌊7S/46⌋ + 10642 | 7s 10° | 100 | 21 |
| Jupiter | ⌊S/12⌋ + ⌊S/1032⌋ + 14297 | 5s 22° | 92 | × 3/7 |
| Venus | ⌊10S/6⌋ − ⌊10S/243⌋ + 10944 | 2s 20° | 320 | 11 |
| Saturn | ⌊S/30⌋ + ⌊6S/10000⌋ + 11944 | 8s 7° | 63 | × 7/6 |
| Uranus | ⌊S/84⌋ + ⌊S/7224⌋ + 16277 | 4s 4° | 644 | × 21/49 |

- The six planets take two corrections, มนทผล and มหาผล. Both use the shadow table 0, 244, 427, 488 at 0°, 30°, 60°, 90°.
- **Rahu** = 15150 − ⌊S/20⌋ − ⌊S/265⌋.
- **Thai Ketu** goes once round backwards in 679 days: position in the cycle = (horakhun − 1 − 344) mod 679.

**Speed** is the motion over the day around the moment, from the same formulas with no remainders dropped. **Retrograde** means negative speed.

## Lagna

Meeus, *Astronomical Algorithms*: sidereal time (12.4), ascendant (chapter 14), four-term nutation (chapter 22). IAU 2006 mean obliquity and precession. Lahiri ayanamsa 23.857092° at J2000.0, the Swiss Ephemeris value. Inside the polar circles the point on the eastern horizon is used. Beyond 89° latitude there is an error.

The lagna is astronomical Lahiri and the planets are Suriyayat, as the owner decided. The two zodiacs differ by about a quarter of a degree at the Sun.

## Neptune, Pluto and the tenth lagna

Suriyayat has no rule for them, so they are astronomical, in the Lahiri zodiac of the lagna.

- **Neptune and Pluto**: `outer.tsv` holds their positions from the Sun every 500 days, from [JPL Horizons](https://ssd.jpl.nasa.gov/horizons/) (system barycentres 8 and 9). The program interpolates it (Lagrange, six rows), takes off the Earth of Standish's [approximate elements](https://ssd.jpl.nasa.gov/planets/approx_pos.html) (table 2a), and adds light time, aberration and precession (Meeus, chapters 21 and 23).
- **Tenth lagna (ทศมลัคนา)**: the point of the ecliptic on the meridian (Meeus, chapter 14), from the same sidereal time as the lagna.
- They are read only in birth charts. The transit search and the transit wheel keep the ten Suriyayat bodies.

## Accuracy

Against published Suriyayat values:

| Check | Result |
| --- | --- |
| MyHora almanac, 24:00, 299 days in 2300-2700 BE, ten bodies | 2990 of 2990 equal to the arcminute (checked once; 16 days kept as a test) |
| MyHora natal page, nine invented moments 1936-2049 | 90 of 90 equal |
| SIRA example, 14 March 2551, 24:00 | Mean Sun, power, Sun, Moon, Mars equal |
| Retrograde flag, each day of 2023-2029, against MyHora's periods | 99.1% of planet-days equal; the rest are close to stations |

Lagna against Swiss Ephemeris, 18 places and dates in 1700-2390: largest difference 0.0023°.

Neptune and Pluto against JPL Horizons, 40 dates in 1600-2400 that are not rows of the table: largest difference 1.5″ and 0.8″ (`TestOuterPlanetsAgainstHorizons`).

### Suriyayat against the real sky

Suriyayat minus Swiss Ephemeris (Lahiri), degrees. The last three columns cover 1950-2050, one sample every 7.3 days.

| Body | 2000-01-01 | 1980-05-15 | 1969-10-02 | Mean | RMS | Largest |
| --- | --- | --- | --- | --- | --- | --- |
| Sun | −0.30 | +0.07 | −0.48 | −0.25 | 0.33 | 0.7 |
| Moon | +0.40 | +0.23 | +1.22 | +1.34 | 2.11 | 4.4 |
| Mars | +1.37 | +0.65 | +1.71 | +0.74 | 1.51 | 7.9 |
| Mercury | +7.63 | +7.83 | −11.03 | −0.67 | 9.80 | 23.8 |
| Jupiter | +0.40 | +0.77 | +1.25 | +1.28 | 1.42 | 2.9 |
| Venus | −1.06 | +4.91 | −1.13 | −0.63 | 3.78 | 13.4 |
| Saturn | −6.34 | −3.13 | −5.64 | −4.04 | 4.21 | 6.9 |
| Rahu | −0.66 | −0.61 | −0.59 | −0.66 | 0.67 | 0.8 |
| Uranus | −1.73 | −5.55 | −2.23 | +1.52 | 5.22 | 9.9 |

Ketu is left out: Thai Ketu is not a point in the sky.

These differences belong to the old constants, not to the code:

- **Mercury**: its mean longitude is now 34° ahead of the real one. The error in the position is largest when Mercury passes between the Earth and the Sun. The RMS error grows steadily, from 5.5° around 1250 to 10° now.
- **Venus**: mean longitude 5.6° behind, with the same effect near the Earth.
- **Saturn**: mean longitude 4.3° behind.
- **Moon**: the method has one correction. The real Moon needs several (evection alone is 1.3°).
- **Uranus**: the mean longitude is right for 2000, but it moves about 0.05° a year too fast and has almost no correction for its oval orbit.

## Things to know

1. **Flutter.** The rules drop remainders, so a position can step back and forth by a few arcminutes from hour to hour. The largest step seen in an hour is 24′ for Mars and 22′ for Venus, both when close to the Earth. MyHora has the same flutter. A planet at a sign boundary can cross it several times in a day, so the scanner must merge crossings that are undone within about a day.
2. **Stations.** The shadow table has corners, so Mars can pause twice at one station. Retrograde dates can differ from MyHora's by a few days, or up to about two weeks for Mars and Uranus. Example: on 16 April 2049 MyHora still marks Venus retrograde, two days after our station.
3. **เถลิงศก day 2567.** On 16 April 2024 MyHora shows the Sun, Moon, Mercury and Venus 1′ further on than these rules. Its figures fit a clock 18 minutes later on that day only. The new year days of 2568 and 2569 agree. The rule was kept.
4. **Uranus is a modern addition.** It cannot be in the ancient text, as the planet was discovered in 1781. The version here is in RK (1929) and in MyHora's almanac.
5. **Where sources disagree.** THN and AstroNeemo count the time for avoman from dawn (ย่ำรุ่ง) but all other quantities from midnight. RK, SIRA and MyHora count everything from midnight, and that is used. AstroNeemo's example for 27 October 2526 has slips: its horakhun gives Saturday, but the day was a Thursday. Only its tables and one Sun step are used.
6. **The old Python app** was not Suriyayat. It moved Swiss Ephemeris positions by constants, and its Ketu ran forwards. Results will differ from it.
