// What ExportPreview answers under `npm run dev`: real reports of invented people,
// written by TestSamples of app/internal/export without their fonts. Sections can be
// switched off; the columns of the tables always stay.
import type { ExportRequest } from './types'

const pages = import.meta.glob<string>('../fixtures/preview/*.html', { query: '?raw', import: 'default' })
const fonts = import.meta.glob<string>('../../../internal/export/fonts/*.woff2', { query: '?inline', import: 'default' })
const RANGES: [family: string, file: string, range: string][] = [
  ['AA Inter', 'Inter', 'U+0000-00FF,U+2000-206F,U+2212'],
  ['AA Thai', 'NotoSansThai', 'U+0E01-0E5B,U+200C-200D,U+25CC'],
]

let faces: Promise<string> | undefined
const allFaces = async () => (await Promise.all(RANGES.flatMap(([family, file, range]) => [400, 500, 600, 700].map(async (weight) =>
  `@font-face{font-family:"${family}";font-weight:${weight};unicode-range:${range};src:url("${await fonts[`../../../internal/export/fonts/${file}-${weight}.woff2`]()}")}`)))).join('\n')

export async function preview(req: ExportRequest): Promise<string> {
  if (req.format === 'json') return JSON.stringify({ format: 'aetoxastro-export', report: req.report, birth: req.a }, null, 2)
  if (req.format === 'ics') return 'BEGIN:VCALENDAR\nVERSION:2.0\nEND:VCALENDAR\n'
  if (req.format === 'md') return `# ${req.a.name}\n\n${(req.options.sections ?? []).map((s) => `## ${s}\n`).join('\n')}`
  const doc = new DOMParser().parseFromString(await pages[`../fixtures/preview/${req.report}.html`](), 'text/html')
  for (const s of doc.querySelectorAll<HTMLElement>('[data-part]')) if (req.options.sections && !req.options.sections.includes(s.dataset.part!)) s.remove()
  doc.querySelector('style')!.prepend(await (faces ??= allFaces()))
  return '<!doctype html>\n' + doc.documentElement.outerHTML
}
