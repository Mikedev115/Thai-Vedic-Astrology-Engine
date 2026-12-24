// The wheel of the chart (ราศีจักร), with the drawing rules of the program.
import { bodiesIn, crossLines, polar, rays, signAngle, spots } from '../src/lib/geometry'
import { spotOf } from '../src/lib/path'
import { PLANETS, type Body, type Placement } from '../src/lib/types'

const W = { r: 320, h: 66 }
const at = ([x, y]: [number, number]) => `x="${x}" y="${y}"`

export function wheel(svg: SVGSVGElement, longitudes: number[], signs: string[], numerals: Record<string, string>): Map<Body, SVGTextElement> {
  const here = PLANETS.map((b, i) => spotOf(b, longitudes[i])) as unknown as Placement[]
  let out = `<circle class="face" cx="500" cy="500" r="480"/><path class="lines" d="${crossLines(W, 500)}"/><circle class="lines" cx="500" cy="500" r="${W.r}"/>`
  out += `<circle class="thin" cx="500" cy="500" r="440"/><circle class="thin" cx="500" cy="500" r="454"/><path class="thin" d="${rays(12, W.r, 440)}${rays(72, 440, 454)}"/>`
  signs.forEach((name, i) => { out += `<text class="sign" ${at(polar(signAngle(i + 1), 380))}>${name}</text>` })
  out += '<g id="bodies">'
  for (let sign = 1; sign <= 12; sign++) {
    const bodies = bodiesIn(here, sign)
    spots(W, sign, bodies.length, 62).forEach((s, i) => { out += `<text class="body" data-body="${bodies[i]}" ${at([500 + s.x, 500 - s.y])}>${numerals[bodies[i]]}</text>` })
  }
  for (const p of here) {
    const [x, y] = polar(75 + (p as unknown as { longitude: number }).longitude, 440)
    out += `<circle cx="${x}" cy="${y}" r="6" fill="#fff"/>`
  }
  svg.innerHTML = out + '</g>'
  return new Map([...svg.querySelectorAll<SVGTextElement>('.body')].map((t) => [t.dataset.body as Body, t]))
}
