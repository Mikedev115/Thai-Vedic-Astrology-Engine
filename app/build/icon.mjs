import { createRequire } from 'node:module'
import fs from 'node:fs'
import path from 'node:path'
// Draws the icon of the program: appicon.png and windows/icon.ico.
//   node app/build/icon.mjs
const here = import.meta.dirname
const { chromium } = createRequire(path.join(here, '../frontend/package.json'))('playwright-core')
// Everything on a 1024 grid. The wheel is the rasi chart of the program.
const wheel = (r, b, line, petals, diagonals = true) => {
  const e = Math.sqrt(r * r - b * b), d = r * Math.SQRT1_2
  const ring = petals ? Array.from({ length: 24 }, (_, i) => {
    const a = (i * 15 * Math.PI) / 180, w = (7.5 * Math.PI) / 180, p = (q, t) => `${(q * Math.sin(t)).toFixed(1)} ${(-q * Math.cos(t)).toFixed(1)}`
    return `<path d="M${p(r + 8, a - w)}Q${p(r + 40, a - w)} ${p(r + 62, a)}Q${p(r + 40, a + w)} ${p(r + 8, a + w)}"/>` }).join('') : ''
  return `<g fill="none" stroke="#fff" stroke-linecap="round" stroke-linejoin="round" transform="translate(512 512)">
    <circle r="${r}" stroke-width="${line * 1.35}"/>
    <g stroke-width="${line}"><path d="M${-b} ${-e}V${e}M${b} ${-e}V${e}M${-e} ${-b}H${e}M${-e} ${b}H${e}"/>
    ${diagonals ? `<path d="M${-b} ${-b}L${-d} ${-d}M${b} ${-b}L${d} ${-d}M${-b} ${b}L${-d} ${d}M${b} ${b}L${d} ${d}"/>` : ''}</g>
    <g stroke-width="${line * 0.7}" opacity=".62">${ring}</g></g>`
}
const svg = (size) => {
  // Small sizes are drawn in whole pixels: size: [inset, radius, distance of the lines, line, diagonals]
  const small = { 16: [0, 6, 2.5, 1, false], 20: [0, 7.6, 2.5, 1, false], 24: [0, 9.2, 3.5, 1, false], 32: [0, 12.4, 4, 2, false], 40: [1, 15, 4.5, 1.5, true], 48: [1, 18, 6, 2, true], 64: [2, 23, 7, 2, true] }[size]
  const u = 1024 / size
  const [inset, r, b, line, diagonals] = small ? [...small.slice(0, 4).map((v) => v * u), small[4]] : [40, 300, 88, 15, true], petals = !small
  const s = 1024 - 2 * inset
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1024 1024">
  <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a3a3c"/><stop offset="1" stop-color="#0b0b0c"/></linearGradient></defs>
  <rect x="${inset}" y="${inset}" width="${s}" height="${s}" rx="${s * 0.225}" fill="url(#g)"/>
  <rect x="${inset + 4}" y="${inset + 4}" width="${s - 8}" height="${s - 8}" rx="${s * 0.225 - 4}" fill="none" stroke="#fff" stroke-opacity=".16" stroke-width="8"/>
  ${wheel(r, b, line, petals, diagonals)}</svg>`
}
const browser = await chromium.launch({ channel: 'msedge' }), page = await browser.newPage()
const sizes = [16, 20, 24, 32, 40, 48, 64, 96, 128, 256, 1024], png = {}
for (const n of sizes) {
  await page.setViewportSize({ width: n, height: n })
  await page.setContent(`<style>*{margin:0}svg{display:block}</style>${svg(n)}`)
  png[n] = await page.screenshot({ omitBackground: true })
}
fs.writeFileSync(path.join(here, 'appicon.png'), png[1024])
await browser.close()
// ICO with PNG images
const list = sizes.filter((n) => n <= 256), head = Buffer.alloc(6 + 16 * list.length); head.writeUInt16LE(1, 2); head.writeUInt16LE(list.length, 4)
let at = head.length
list.forEach((n, i) => { const o = 6 + 16 * i; head[o] = head[o + 1] = n % 256; head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6); head.writeUInt32LE(png[n].length, o + 8); head.writeUInt32LE(at, o + 12); at += png[n].length })
fs.writeFileSync(path.join(here, 'windows/icon.ico'), Buffer.concat([head, ...list.map((n) => png[n])]))
