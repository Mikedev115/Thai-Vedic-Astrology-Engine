# Astro rebuild roadmap

Full rebuild of the app. The old code (`backend/`, `frontend/`, `electron/`) was removed on 24 December 2026; it is still in the git history up to tag `v2.0.0`. All new code lives in `app/`.

## Decisions

| Topic | Decision |
| --- | --- |
| Planet positions | Suriyayat (สุริยยาตร์) only, computed with the real algorithm. No offsets, no modes, no manual tuning. |
| Lagna | Sidereal, Lahiri ayanamsa, computed in pure Go. Not adjustable. |
| Houses | Whole Sign only. |
| Ketu | Thai Ketu (เกตุไทย) from Suriyayat. Not forced opposite Rahu. |
| Bodies | Lagna, Sun, Moon, Mars, Mercury, Jupiter, Venus, Saturn, Rahu, Ketu, Uranus. Neptune, Pluto and the tenth lagna are shown in birth charts only, computed astronomically because Suriyayat has no formula for them (owner decision, 24 December 2026; before that they were left out). |
| Dignities and yogas | The owner's own table and reference chart, not Thai Wikipedia or MyHora (24 December 2026). |
| New feature | Taksa (ทักษา). |
| Removed | อินทภาส-บาทจันทร์. Owner decision: not used anywhere in the new app. |
| Stack | Go + Svelte 5 + Vite, packaged with Wails v2 as one Windows `.exe`. Replaces Python, Next.js and Electron. |
| Web hosting | Not in scope. The rebuild is a desktop app. |
| UI | Black and white, in the spirit of the Apple online store, light and dark; ลัคนา alone is red, on screen and in reports. Google Fonts, bundled with the app. Traditional Thai chart layout modelled on MyHora. Text is 14px, small text 12px or more; the owner found 16px too large. Numerals of planets stand large by themselves, without a circle. |

## Rules for every phase

1. Work only inside the folders the phase owns. Never edit the old code.
2. No network calls at runtime except optional place search.
3. Every formula names its source in a comment. If sources disagree, write it in `docs/calculation.md`, never guess silently.
4. Each phase ships with tests. `go vet ./...` and `go test ./...` must pass in `app/`.
5. Real birth data (the old database, `backend/scratch*`) is private. Never send it to a website or put it in tests. Use invented or public dates.
6. Do not commit or push. The owner decides that.

## Phases

### Phase 1: Calculation core (three subagents in parallel)

| Work | Folder | Done when |
| --- | --- | --- |
| 1A Suriyayat positions and Lahiri lagna | `app/internal/engine` | Positions checked against published worked examples; lagna within 0.05° of the old Swiss Ephemeris fixtures and other independent values |
| 1B Chart logic: D1/D3/D9, houses, dignity, aspects, nakshatra, Vimshottari dasha, yogas, compatibility | `app/internal/chart` | Each rule tested; known bugs of the old code covered by a test |
| 1C Taksa | `app/internal/taksa` | All 8 birth-day tables tested, including Wednesday night and birth before sunrise |

### Phase 2: App services

- `app/internal/store`: SQLite saved charts, import of the old database, no duplicate or empty saves.
- `app/internal/scan`: transit scanner that finds events and prints degrees from the same positions, refines each event to the minute, counts houses from the natal lagna.
- `app/service.go`: the methods the UI calls.

### Phase 3: Export

- PDF, Markdown and JSON for natal, compatibility, transit and scanner reports, plus ICS for scanner events.
- Done when every format is written to disk for every report, reopened and checked: Thai text readable in the PDF, JSON parses, ICS valid, cancelled and failed saves show a clear message.

### Phase 4: New UI

- The owner approved the mockup on 24 December 2026 (`ui-approved.png`). Contract with Go: `ui-contract.md`.
- Svelte screens from the approved mockup: natal, compatibility, transit timeline, Taksa, scanner, saved charts, export.
- Done when each screen works in light and dark, at small and large window sizes, by keyboard, and with loading, empty and error states.

### Phase 4b: Second UI

The owner asked for it on 24 December 2026, because the first one was too large, stood still, made people type the place of birth, and needed a chart before it showed any transit. `redesign/prototype.html` is the approved prototype; open it in Edge.

- The app opens on the sky of now. A chart is optional there.
- Every place in Thailand can be picked: region, province, district, or a dot on the map.
- The library is a sidebar beside every screen instead of a screen of its own.
- One dial for the sky and for a birth. Planets glide; nothing moves when Windows is set to show no animations.

### Phase 4c: New navigation

The owner found the menus hard to use and approved `redesign/navigation.html` on 24 December 2026. It replaces what Phase 4b says about the first page, the library and the pages of the sky.

- Every edge has one job. Left: which page. Top: whose chart, and how it is drawn. Right: what to read. Bottom: what moves the chart.
- The chart stays on screen while reading and searching.
- The app opens on the birth chart. Taksa is one of its charts and no page of its own.
- The library opens under the name of the person, on every page.

### Phase 5: Whole-app testing

- End-to-end run of every screen and every export in the packaged `.exe`.
- A separate reviewer agent reads the code without seeing the authors' notes.
- Real charts the owner trusts are compared planet by planet.

### Phase 6: Docs and cleanup

- New README, `docs/calculation.md`, user guide, build script.
- Remove the old code. Done, the owner confirmed.

## Known bugs that must not return

- Planet offsets that jump when a planet turns retrograde.
- Transit charts that ignore the natal settings or count houses from the transit lagna.
- Transit date shown 12 hours early.
- D3 and D9 wheels showing D1 houses.
- Scanner events and displayed degrees coming from different calculations.
- Changing a setting saving duplicate or empty charts.
- Different place, time or timezone not updating on re-save.
