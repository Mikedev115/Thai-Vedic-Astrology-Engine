// Package apicore holds the parts of the service that the desktop app and the
// WebAssembly build share: the wire types of docs/ui-contract.md, the Thai
// messages of the errors of the inner packages, and the chart and report
// builders. It imports only internal packages and the standard library.
package apicore

import (
	"time"

	"aetoxastro/internal/chart"
	"aetoxastro/internal/model"
	"aetoxastro/internal/view"
)

// ChartView is one chart, ready to show, see internal/view.
type ChartView = view.View

// CompareView is the compatibility of two charts.
type CompareView struct {
	A       ChartView      `json:"a"`
	B       ChartView      `json:"b"`
	Rules   []chart.Rule   `json:"rules"`
	Aspects []model.Aspect `json:"aspects"`
}

// Names are the Thai names the UI shows.
type Names struct {
	Signs      []string              `json:"signs"`      // 12
	Houses     []string              `json:"houses"`     // 12
	Nakshatras []string              `json:"nakshatras"` // 27
	Rerks      []string              `json:"rerks"`      // 9
	Bodies     map[model.Body]string `json:"bodies"`
	Numerals   map[model.Body]string `json:"numerals"`
}

// ExportOptions chooses what PDF and Markdown show, with the names of
// internal/export. A missing list means everything. (The type has to be here:
// the generated TypeScript cannot have a namespace called export.)
type ExportOptions struct {
	Sections []string `json:"sections"`
	Columns  []string `json:"columns"`
}

// ExportRequest says what to export.
type ExportRequest struct {
	Report  string            `json:"report"` // natal, compare, transit or scan
	Format  string            `json:"format"` // pdf, md, json or ics (scan only)
	A       model.BirthData   `json:"a"`
	B       *model.BirthData  `json:"b"`       // compare
	At      *time.Time        `json:"at"`      // transit
	Scan    *model.ScanResult `json:"scan"`    // scan
	Options ExportOptions     `json:"options"` // sections and planet columns
}

// ExportResult says where the file is.
type ExportResult struct {
	Path      string `json:"path"`
	Cancelled bool   `json:"cancelled"` // the user closed the save dialog
}

// Place is a place of birth to choose from.
type Place struct {
	Name     string  `json:"name"`     // เมืองเชียงใหม่
	Province string  `json:"province"` // เชียงใหม่
	Lat      float64 `json:"lat"`
	Lon      float64 `json:"lon"`
	Timezone string  `json:"timezone"` // "" when not known, then the user has to choose
}

// ZoneOffset is a distance from UTC and the moment from which it holds.
type ZoneOffset struct {
	From    int64 `json:"from"`    // Unix seconds
	Seconds int   `json:"seconds"` // east of UTC
}

// LibraryStatus says whether the saved charts can be used.
type LibraryStatus struct {
	State string `json:"state"` // ok, damaged, locked, readonly, newer or other
	Path  string `json:"path"`  // the chart file
	Kept  string `json:"kept"`  // after ResetLibrary: where the damaged file is now
}

// UpdateInfo is the answer of CheckUpdate.
type UpdateInfo struct {
	Current string `json:"current"`
	Version string `json:"version"` // the newer version, "" when there is none
	Notes   string `json:"notes"`   // plain text
	Size    int64  `json:"size"`    // bytes, 0 when not known
	Manual  string `json:"manual"`  // why only the download page helps, "" when DownloadUpdate works
}
