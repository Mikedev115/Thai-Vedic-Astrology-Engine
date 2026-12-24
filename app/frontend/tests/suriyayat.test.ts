import { expect, it } from 'vitest'
import { pace, positions } from '../site/suriyayat'
import { WORLDS } from '../src/lib/space/astro'
import { PLANETS } from '../src/lib/types'
import go from './suriyayat.json'

// Written by engine.Positions and scan.Paces: arcminutes and paces from 1921 to 2099.
it('the web page has the same positions as the Go program', () => {
  for (const { t, lon } of go) expect(positions(Date.parse(t)).map((x) => Math.round(x * 60)), t).toEqual(lon)
})
it('and the same paces', () => {
  for (const { t, pace: paces } of go) for (const w of WORLDS) expect(pace(w, Date.parse(t)), `${w} ${t}`).toBe(paces[PLANETS.indexOf(w)])
})
