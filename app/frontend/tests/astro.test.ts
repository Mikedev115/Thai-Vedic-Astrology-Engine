import { describe, expect, it } from 'vitest'
import { apart, centuries, fromEquator, heavens, lahiri, moonPath, orbit, aroundSun, speed, turn, type Real } from '../src/lib/space/astro'

// JPL Horizons, seen from the middle of the Earth: longitude and latitude in the
// ecliptic of the date, and the distance in astronomical units.
const HORIZONS: Record<string, Partial<Record<Real, [number, number, number]>>> = {
  '1648-01-22T00:00:00.000Z': {
    Sun: [301.714, 0, 0.984693],
    Mercury: [277.924, 2.127, 0.867485],
    Venus: [256.851, 4.605, 0.519482],
    Moon: [270.35, 0.284, 0.00262497],
    Mars: [303.486, -1.061, 2.37626],
    Jupiter: [158.333, 1.281, 4.57967],
  },
  '1800-01-01T12:00:00.000Z': {
    Sun: [280.939, 0, 0.98322],
    Mercury: [267.941, 3.233, 0.714445],
    Venus: [234.15, 3.27, 0.70947],
    Moon: [354.7, -3.234, 0.00264183],
    Mars: [244.683, 0.117, 2.23942],
    Jupiter: [84.464, -0.302, 4.18216],
    Saturn: [128.766, 0.664, 8.22355],
    Uranus: [177.127, 0.769, 18.0394],
  },
  '1900-01-01T12:00:00.000Z': {
    Sun: [280.663, 0, 0.983264],
    Mercury: [259.639, 1.056, 1.15056],
    Venus: [306.996, -1.686, 1.46241],
    Moon: [279.616, 1.744, 0.00245052],
    Mars: [284.253, -0.928, 2.40071],
    Jupiter: [241.234, 0.814, 6.10783],
    Saturn: [267.775, 1.007, 11.0228],
    Uranus: [250.167, 0.063, 19.8335],
  },
  '1992-07-25T00:00:00.000Z': {
    Sun: [122.302, 0, 1.01573],
    Mercury: [136.471, -4.287, 0.608465],
    Venus: [133.676, 1.386, 1.68528],
    Moon: [57.338, 2.845, 0.00253531],
    Mars: [58.776, -0.872, 1.53471],
    Jupiter: [163.811, 1.087, 6.14782],
    Saturn: [316.125, -0.996, 8.90856],
    Uranus: [285.356, -0.433, 18.5711],
  },
  '2023-06-08T18:13:36.000Z': {
    Sun: [77.708, 0, 1.01497],
    Mercury: [55.871, -2.541, 1.01335],
    Venus: [122.987, 2.374, 0.674701],
    Moon: [320.383, -4.912, 0.00245066],
    Mars: [131.053, 1.401, 2.05866],
    Jupiter: [35.033, -1.096, 5.6547],
    Saturn: [337.144, -1.548, 9.55743],
    Uranus: [50.621, -0.311, 20.544],
  },
  '2026-12-24T06:17:00.000Z': {
    Sun: [272.437, 0, 0.983582],
    Mercury: [267.636, -1.098, 1.43895],
    Venus: [226, 3.249, 0.594737],
    Moon: [95.305, 3.707, 0.00238411],
    Mars: [158.669, 3.012, 0.97682],
    Jupiter: [146.819, 0.899, 4.70029],
    Saturn: [8.092, -2.489, 9.26134],
    Uranus: [62.555, -0.143, 18.5671],
  },
  '2100-01-01T12:00:00.000Z': {
    Sun: [281.114, 0, 0.983351],
    Mercury: [288.818, -2.123, 1.38154],
    Venus: [320.672, -1.841, 1.12256],
    Moon: [164.424, 0.478, 0.00248101],
    Mars: [29.729, 0.961, 0.874443],
    Jupiter: [201.259, 1.278, 5.5379],
    Saturn: [205.66, 2.424, 9.86598],
    Uranus: [17.744, -0.629, 19.8333],
  },
  '2399-12-31T12:00:00.000Z': {
    Sun: [279.266, 0, 0.983744],
    Mercury: [258.1, 1.562, 1.10151],
    Venus: [268.199, 0.185, 1.66583],
    Moon: [318.676, 1.024, 0.00269302],
    Mars: [248.631, 0.057, 2.33303],
    Jupiter: [291.275, -0.169, 6.13414],
  },
}
const off = (a: number, b: number) => Math.abs(turn(a - b + 180) - 180)

describe('the real sky', () => {
  for (const [time, bodies] of Object.entries(HORIZONS)) {
    it(`agrees with JPL Horizons on ${time.slice(0, 10)}`, () => {
      const ms = Date.parse(time)
      const sky = heavens(ms)
      for (const [body, [lon, lat, au]] of Object.entries(bodies)) {
        const x = sky[body as Real]
        expect(off(x.lon, lon - lahiri(centuries(ms))), `${body} longitude`).toBeLessThan(0.3)
        expect(Math.abs(x.lat - lat), `${body} latitude`).toBeLessThan(0.1)
        expect(Math.abs(x.au / au - 1), `${body} distance`).toBeLessThan(0.01)
      }
    })
  }

  it('knows which planets go backward', () => {
    // Mercury stood still on 1 April 2024 and turned back; Rahu always does.
    expect(speed('Mercury', Date.UTC(2024, 3, 10))).toBeLessThan(0)
    expect(speed('Mercury', Date.UTC(2024, 5, 10))).toBeGreaterThan(0)
    expect(speed('Rahu', Date.UTC(2024, 5, 10))).toBeLessThan(0)
  })

  it('puts Spica at 0° Libra, where the Lahiri zodiac has it', () => {
    const spica = fromEquator(201.298, -11.161, 0)
    expect(off(spica.lon, 180)).toBeLessThan(0.05)
  })

  it('draws paths that go through the planets', () => {
    const ms = Date.UTC(2026, 11, 24)
    const sky = heavens(ms)
    for (const w of ['Venus', 'Mars', 'Saturn'] as const) {
      expect(Math.min(...orbit(w, ms, 720).map((p) => apart(p, aroundSun(w, ms)))), w).toBeLessThan(0.6)
    }
    expect(Math.min(...moonPath(ms, 720).map((p) => apart(p, sky.Moon)))).toBeLessThan(0.6)
  })
})
