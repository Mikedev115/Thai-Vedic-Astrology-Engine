# Aetox Astro rebuild roadmap

Full rebuild of the app. The old code (`backend/`, `frontend/`, `electron/`) was removed on 24 December 2026; it is still in the git history up to tag `v2.0.0`. All new code lives in `app/`.

## Decisions

| Topic | Decision |
| --- | --- |
| Planet positions | Suriyayat (สุริยยาตร์) only, computed with the real algorithm. No offsets, no modes, no manual tuning. |
| Lagna | Sidereal, Lahiri ayanamsa, computed in pure Go. Not adjustable. |
| Houses | Whole Sign only. |
| Ketu | Thai Ketu (เกตุไทย) from Suriyayat. Not forced opposite Rahu. |
| Bodies | Lagna, Sun, Moon, Mars, Mercury, Jupiter, Venus, Saturn, Rahu, Ketu, Uranus. Neptune and Pluto are dropped because Suriyayat has no formula for them. |
| New feature | Taksa (ทักษา). |
| Removed | อินทภาส-บาทจันทร์. Owner decision: not used anywhere in the new app. |
| Stack | Go + Svelte 5 + Vite, packaged with Wails v2 as one Windows `.exe`. Replaces Python, Next.js and Electron. |
| Web hosting | Not in scope. The rebuild is a desktop app. |
| UI | Black and white, in the spirit of the Apple online store, light and dark. Google Fonts, bundled with the app. Traditional Thai chart layout modelled on MyHora. Body text 16px, nothing below 14px. |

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
