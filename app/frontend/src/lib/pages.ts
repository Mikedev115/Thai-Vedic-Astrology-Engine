// Lays the page that a PDF is printed from out in sheets of paper, like the
// browser does when it prints it: one column of text for each sheet, so that the
// same rules decide where a page ends. See app/internal/export/report.css.

/** A4 and the margins of @page in report.css, in millimetres. */
export const PAPER = { width: 210, height: 297, top: 16, side: 14, bottom: 18 }
/** Between two sheets. */
export const GAP = 8
/** From the top of one sheet to the top of the next. */
export const STEP = PAPER.height + GAP
/** A long search shows its beginning only; the file has everything. */
export const MOST_ROWS = 300

/** 263 mm are 994.02 px, and printing rounds that up. One row of a table can depend on it. */
const COLUMN = 995
const css = `@media screen {
  html { background: none; overflow: hidden; }
  body {
    width: ${PAPER.width}mm; max-width: none; margin: 0; padding: ${PAPER.top}mm ${PAPER.side}mm ${PAPER.bottom}mm;
    columns: 1; column-fill: auto; column-height: ${COLUMN}px; column-wrap: wrap; gap: calc(${STEP}mm - ${COLUMN}px);
  }
  thead, thead tr { break-after: avoid; }
  .again { break-before: column; break-after: avoid; }
  .again th { padding-top: calc(1.6mm - 0.5px); color: #6a6a6f; white-space: nowrap; vertical-align: bottom; border-bottom: 1.5px solid #1d1d1f; }
  .pair .again th, .rules .again th, .aspects .again th { white-space: normal; overflow-wrap: anywhere; }
}`

export interface Sheets {
  count: number
  /** Rows were left out at the end. */
  cut: boolean
}

/** Prepares a page that was just loaded: its fonts must be there before anything is measured. */
export async function prepare(doc: Document): Promise<void> {
  const style = doc.createElement('style')
  style.textContent = css
  doc.head.append(style)
  await Promise.all([...doc.fonts].map((f) => f.load()))
}

/** Puts another version of the same report in its place, without a flash. */
export function replace(doc: Document, html: string): void {
  doc.body.replaceWith(doc.importNode(new DOMParser().parseFromString(html, 'text/html').body, true))
}

/** Breaks the page into sheets and counts them. */
export function layOut(doc: Document): Sheets {
  const rows = doc.querySelectorAll('.events tbody tr')
  const cut = rows.length > MOST_ROWS
  if (cut) for (const row of [...rows].slice(MOST_ROWS)) row.remove()
  const mm = doc.body.getBoundingClientRect().width / PAPER.width
  const sheetOf = (e: Element) => Math.floor((e.getBoundingClientRect().top / mm - PAPER.top + 0.5) / STEP)

  // Only printing repeats the head of a table on every page.
  for (const table of doc.querySelectorAll<HTMLTableElement>('.block > table')) {
    const head = table.tHead?.rows[0]
    const body = [...table.tBodies].flatMap((b) => [...b.rows])
    if (!head || !body.length) continue
    let at = sheetOf(body[0])
    for (const row of body) {
      if (sheetOf(row) <= at) continue
      const again = head.cloneNode(true) as HTMLElement
      again.className = 'again'
      again.setAttribute('aria-hidden', 'true')
      row.before(again)
      at = sheetOf(row)
    }
  }
  return { count: Math.max(1, Math.round((doc.body.getBoundingClientRect().height / mm + GAP) / STEP)), cut }
}

/** Where a part of the report starts, in millimetres from the top of the first sheet. */
export function topOf(doc: Document, part: string): number | null {
  const at = doc.querySelector(`[data-part="${part}"]`)
  return at && at.getBoundingClientRect().top / (doc.body.getBoundingClientRect().width / PAPER.width)
}
