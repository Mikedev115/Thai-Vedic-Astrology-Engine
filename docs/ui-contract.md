# Contract between the Go service and the Svelte UI

The UI calls bound Wails methods of one Go struct, `App` in `app/service.go`. JSON field names are the json tags of the Go types. Times are ISO strings in UTC; the UI shows them in the birth timezone with Buddhist years.

A failed call rejects with a short Thai sentence that can be shown as it is. The service translates every typed error of the inner packages; an unknown error becomes a general Thai message and the detail goes to the log file.

## Types

Shared types come from `internal/model`. The service adds the types below. `ChartView` is `view.View` in `internal/view`, with `PlanetRow` as `view.Row` and `Mark` as `view.Mark`, because the exported JSON uses them too.

```go
type ChartView struct {
	Chart       model.Chart    `json:"chart"`
	TanuSet     chart.TanuSet  `json:"tanuSet"`     // of D1
	LifePeriods []taksa.Period `json:"lifePeriods"` // ทักษาเสวยอายุ, ages in years
	Rows        []PlanetRow    `json:"rows"`        // the planet table of D1, lagna first
	Divided     Divided        `json:"divided"`     // the same table for d3 and d9
	Tables      Tables         `json:"tables"`      // every wheel as a table: d1, d3 and d9
}

type WheelTable struct { // one of Tables
	Rows   []WheelRow `json:"rows"`   // lagna, the ten planets, then Neptune, Pluto, Tenth
	Houses []HouseRow `json:"houses"` // 1 to 12
}

type WheelRow struct {
	Body      model.Body `json:"body"`
	Name      string     `json:"name"`
	Numeral   string     `json:"numeral"`
	Sign      string     `json:"sign"`
	Degree    string     `json:"degree"` // "" in d3 and d9
	House     int        `json:"house"`
	HouseName string     `json:"houseName"`
	Lords     []string   `json:"lords"`  // rulers of the house it stands in
	Status    []Mark     `json:"status"` // ปกติ when it holds no standard; empty for ลัคนา and ทศมลัคนา
	Poison    string     `json:"poison"` // d3 only
}

type HouseRow struct {
	House int      `json:"house"`
	Name  string   `json:"name"`
	Sign  string   `json:"sign"`
	Lords []string `json:"lords"`
}

type PlanetRow struct { // one line of the table, ready to show
	Body      model.Body `json:"body"`
	Name      string     `json:"name"`
	Numeral   string     `json:"numeral"` // ๑..๙, ๐, ลั
	Sign      string     `json:"sign"`
	Degree    string     `json:"degree"` // 18°18′; in d3 and d9 the stretched one, as on the dial
	Drekkana  string     `json:"drekkana"`
	Poison    string     `json:"poison"` // ตรียางค์พิษ: พิษนาค, พิษครุฑ, พิษสุนัข, or ""
	PoisonWhy string     `json:"poisonWhy"` // which decanate it is, "" without Poison
	Navamsa   string     `json:"navamsa"`
	Nakshatra string     `json:"nakshatra"`
	Rerk      string     `json:"rerk"`
	Pada      int        `json:"pada"`
	House     string     `json:"house"`
	Lordships []string   `json:"lordships"`
	Marks     []Mark     `json:"marks"` // dignities, พักร, ดับ, ตนุลัคน์, ตนุเศษ (d1 only), เรือนเกณฑ์
}

type Mark struct {
	Text string `json:"text"`
	Tone string `json:"tone"` // strong, weak or plain
	Why  string `json:"why"`  // the rule that gave it, only in PlanetRow.Marks; left out elsewhere
}

type CompareView struct {
	A       ChartView        `json:"a"`
	B       ChartView        `json:"b"`
	Rules   []chart.Rule     `json:"rules"`
	Aspects []model.Aspect   `json:"aspects"`
}

type Names struct { // the only source of Thai names in the UI
	Signs      []string              `json:"signs"`      // 12
	Houses     []string              `json:"houses"`     // 12
	Nakshatras []string              `json:"nakshatras"` // 27
	Rerks      []string              `json:"rerks"`      // 9
	Bodies     map[model.Body]string `json:"bodies"`
	Numerals   map[model.Body]string `json:"numerals"`
}

type Place struct {
	Name     string  `json:"name"`     // เมืองเชียงใหม่
	Province string  `json:"province"` // เชียงใหม่
	Lat      float64 `json:"lat"`
	Lon      float64 `json:"lon"`
	Timezone string  `json:"timezone"`
}

type ExportRequest struct {
	Report  string            `json:"report"` // natal, compare, transit or scan
	Format  string            `json:"format"` // pdf, md, json or ics (scan only)
	A       model.BirthData   `json:"a"`
	B       *model.BirthData  `json:"b"`    // compare
	At      *time.Time        `json:"at"`   // transit
	Scan    *model.ScanResult `json:"scan"` // scan
	Options ExportOptions     `json:"options"` // sections and planet columns, as in internal/export
}

type ExportResult struct {
	Path      string `json:"path"`
	Cancelled bool   `json:"cancelled"` // the user closed the save dialog
}
```

```go
type LibraryStatus struct {
	State string `json:"state"` // ok, damaged, locked, readonly, newer or other
	Path  string `json:"path"`  // the chart file
	Kept  string `json:"kept"`  // after ResetLibrary: where the damaged file is now
}

type UpdateInfo struct {
	Current string `json:"current"`
	Version string `json:"version"` // the newer version, "" when there is none
	Notes   string `json:"notes"`   // plain text, never to be shown as HTML
	Size    int64  `json:"size"`    // bytes, 0 when not known
	Manual  string `json:"manual"`  // why only the download page helps, "" when DownloadUpdate works
}

type ZoneOffset struct { // in time order, the first one starts a day before the engine's first year
	From    int64 `json:"from"`    // Unix seconds from which it holds
	Seconds int   `json:"seconds"` // east of UTC
}
```

`ChartView` keeps its fields. The exported JSON of a chart holds everything `ChartView` shows.

## Methods

| Method | Does |
| --- | --- |
| `Names() Names` | Thai names, read once at start |
| `Read(b BirthData) ChartView` | calculates one chart; saves nothing |
| `Compare(a, b BirthData) CompareView` | compatibility of two people |
| `TransitAt(natal BirthData, at time) scan.Transit` | sky of one moment on the natal houses |
| `SkyAt(at time) scan.Transit` | sky of one moment without a chart: `lagnaSign` and every `house` are 0, no lordships, no aspects |
| `SkyPath(from time, minutes, count int) [][]float64` | longitudes at `count` moments (1000 at most), `minutes` apart, in the order of `model.Planets`; the UI moves the planets along them. Outside the years of the engine it repeats the nearest moment |
| `SkyPaces(from time, count int) [][]string` | for `count` days in a row (1000 at most) how each planet moves by Suriyayat, in the order of `model.Planets`: `usual`, `back` (พักร), `slow` (มนท์) or `fast` (เสริด) |
| `SkyEvents(from, to time) []model.TransitEvent` | every event of up to two years without a chart, for the timeline. It works beside `Scan` and emits nothing |
| `Scan(req ScanRequest) ScanResult` | transit scanner; emits `scan:progress` (0 to 1). An empty `natal` reads the sky as `SkyAt` does |
| `CancelScan()` | stops the running scan; `Scan` then rejects with the text `ยกเลิกแล้ว` |
| `CheckName(name string, b BirthData) taksa.NameCheck` | letters of a name by Taksa place |
| `People(search string) []BirthData` | saved charts, newest first |
| `SavePerson(b BirthData) BirthData` | ID 0 adds, another ID updates |
| `DeletePerson(id int64)` | removes one saved chart |
| `OldDatabases() []string` | old app databases found on this machine |
| `LibraryStatus() LibraryStatus` | whether the chart file can be used, and where it is |
| `ResetLibrary() LibraryStatus` | only for a damaged file: renames it, keeps it, and starts an empty library |
| `ZoneOffsets(timezone string) []ZoneOffset` | every offset of a timezone; the UI converts times only with these |
| `ImportOld(path string) store.ImportResult` | copies their people, only when the user asks |
| `AllPlaces() []Place` | the whole offline list, province by province, the capital district of each first |
| `Places(query string) []Place` | offline Thai places, best match first, at most 20 |
| `PlacesOnline(query string) []Place` | only when the user presses search online |
| `ExportOptions() ExportOptions` | the default options |
| `ExportPreview(req ExportRequest) string` | what `Export` would write, without a file: the HTML page a PDF is printed from, or the text of another format |
| `Export(req ExportRequest) ExportResult` | asks where to save, then writes the file |
| `CancelExport()` | stops the running export; `Export` then rejects with the text `ยกเลิกการส่งออกแล้ว` and an existing file stays as it was |
| `OpenFile(path string)`, `ShowInFolder(path string)` | only for files exported in this session |
| `AppVersion() string` | the version of the program, such as `2.0.0` |
| `KnownUpdate() string` | for the quiet check after the start: the newer version the program knows of, or `""`. Asks GitHub at most once in 24 hours and never rejects |
| `CheckUpdate() UpdateInfo` | asks GitHub now |
| `DownloadUpdate()` | downloads the version `CheckUpdate` found and checks it; emits `update:progress` (0 to 1) |
| `CancelUpdate()` | stops the download; `DownloadUpdate` then rejects with the text `ยกเลิกแล้ว` |
| `InstallUpdate()` | replaces the program, starts the new version and closes this one; refuses during an export |
| `OpenDownloadPage()` | opens the page of the releases in the browser, always the same address |

Nothing is saved unless the user presses save. Nothing is downloaded or installed unless the user presses update; see [updating.md](updating.md).

## Files of the app

All in `%APPDATA%\Aetox Astro`:

| File | What |
| --- | --- |
| `charts.db` | the saved charts |
| `charts-backup.db` | a copy of `charts.db`, made when the charts are first opened on a day. An empty library is not copied. A deleted person stays in the copy until the next day the app is used |
| `charts-damaged-DATE.db` | a damaged file that `ResetLibrary` put aside. The copy of that time is renamed to `charts-backup-DATE.db`, so that the new library cannot replace it |
| `settings.json`, `app.log` | the last export folder; faults without names or birth data |
| `update.json` | when GitHub was last asked for a new version, and which one was found |
| `Export` | the work folder of a PDF export, empty at all other times |
| `WebView` | data of the page. When it cannot be used, `WebView-2` and so on take its place |

To get the charts of a copy back: close the app, rename `charts.db`, and rename the copy to `charts.db`.

`LibraryStatus` and `ResetLibrary` wait up to 5 seconds when another program holds the file.

## Start and close

- When the page has not loaded 20 seconds after WebView2 starts, or WebView2 fails, the app starts itself once more with a new `WebView` folder. If that fails too, it shows a message and ends.
- After an update the new version is started with `--after-update=PID`. It waits up to 30 seconds for the old one to close, and deletes it when its own page has loaded.
- Closing during an export asks whether to wait for it. The answer No cancels the export. Closing waits up to about 5 seconds until running work has cleaned up. That includes an update: a download is deleted, an installation is finished.
