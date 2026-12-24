# Export

Package `app/internal/export` turns finished charts into files. It calculates no positions.

| Report | PDF | Markdown | JSON | ICS |
| --- | --- | --- | --- | --- |
| `Natal`, `Compatibility`, `Transit` | yes | yes | yes | no |
| `Scan` | yes | yes | yes | yes |

## Use

```go
r := export.Natal{Chart: c, Options: export.Options{}}
name := export.FileName(r, export.FormatPDF)              // for the save dialog
err := export.Write(ctx, path, r, export.FormatPDF)       // cancel with ctx
if e, ok := errors.AsType[*export.Error](err); ok { show(e.Message()) } // Thai text
```

- `NewCompatibility` and `NewTransit` fill in the score, aspects and houses from the natal lagna.
- `Exporter{Work: folder}` has the same `Write` and `Bytes` with a work folder of its own for PDF; the app uses `%APPDATA%\Aetox Astro\Export`. Its `Sweep` removes what a killed program has left.
- `HTML(r)` is the print preview: the same page the PDF is printed from. `Bytes` gives any format in memory.
- `Options`: a nil list of sections or columns means all, an empty one means none. They change PDF, HTML and Markdown. JSON and ICS are always complete. The JSON of a chart holds all of `ChartView`: the chart, `tanuSet`, `lifePeriods` and `rows`. The compatibility file has them in `detailsA` and `detailsB`, the transit file in `natalDetails`.

## PDF

The HTML page holds its fonts, styles and drawings and loads nothing. Microsoft Edge prints it without a window; Chrome is the fallback. Pure Go PDF libraries do not place Thai vowels and tone marks correctly, and a browser does.

- The browser gets its own temporary profile, never the user's, and no network.
- The page it prints holds a name and birth data. It lies in a job folder that is removed on every path. A lock file beside the folder, which Windows deletes when its program ends, tells a running job from one that a killed program left; the next export, start or end of the app removes the latter.
- All its processes are in one Windows job, which ends with the export, on cancel, on timeout, or when the app is killed.
- The result must be a complete PDF with the title of the report before it replaces the target.
- Fonts are static files, one for each weight. Chromium turns variable fonts into Type 3 drawings, which copy badly.
- `pdftext.go` then corrects the text behind the letters, without changing what is drawn. Chromium leaves raised tone marks without a character and splits ำ, so copying gave "ที" for "ที่". If a future browser writes PDFs another way, the correction is skipped and the PDF stays as it was.
- A scan of more than 5,000 events (about 300 pages) gives `TooLong` at once, because the browser runs out of memory on very long ones. The other formats have no limit. The time limit is 60 seconds for each megabyte of the page.
- Without Edge and Chrome the error is `NoBrowser`. The other formats still work.

## Saving

`WriteFile` writes a temporary file in the target folder and renames it. A failure leaves the old file as it was. `Error.Kind` tells a missing folder, no permission, a file open elsewhere, a full disk and a bad name apart.

## Choices

- The yogas and aspects of นวางค์ and ตรียางค์ are listed in short, without the descriptions, and only when there are any. JSON has the descriptions.
- Dates are Thai with the year + 543. Times are in the birth timezone; the transit moment is in the timezone it was entered with, plus the birth timezone when the two differ. JSON has CE years and ISO times.
- Compatibility uses an orb of 5° between planets, without the lagnas, as in the old app.
- The lagna of the transit moment is left out, because houses count from the natal lagna.
- พักร is not written beside Rahu and Ketu, which always move backward. JSON keeps the flag.
- The ตรียางค์ and นวางค์ rings of the dial give Aquarius to Saturn (๗) by tradition. The tables give it to Rahu, like the rest of the app.
- A calendar event is 15 minutes long, because some calendars hide events without a length. Its UID stays the same when a scan is repeated.

## Wheels

Numerals are placed by the measured size of their ink, in the largest size that keeps them clear of every line and of each other. If the font or its weight changes, measure `inkWidth` and `inkHeight` in `wheel.go` again.

## Tests

`go test ./internal/export` prints real PDFs and skips that part when no browser is installed. To look at files:

- `AETOX_EXPORT_SAMPLES=folder go test ./internal/export -run TestSamples` writes one of each report and format.
- `AETOX_EXPORT_CHECK=folder go test ./internal/export -run 'TestPDF$'` keeps the difficult PDFs.

Fonts: Inter and Noto Sans Thai from Google Fonts, as packed by Fontsource 5, SIL Open Font License 1.1, licences in `fonts/`.
