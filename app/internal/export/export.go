// Package export turns finished charts into files: PDF, Markdown, plain text,
// JSON and, for the scanner, ICS. It calculates no positions itself.
//
// Every report builds one neutral document (document.go) that both the HTML and
// the Markdown are written from, so the two can never say different things. The
// PDF is the HTML printed by the Edge or Chrome that is already on the computer
// (pdf.go). docs/export.md describes the package for its users.
package export

import (
	"context"
	"fmt"
	"slices"
	"time"

	"aetoxastro/internal/chart"
	"aetoxastro/internal/model"
)

// Section is a part of a report that can be switched on and off. A section that
// a report does not have is ignored.
type Section string

const (
	SectionBasicInfo   Section = "basicInfo"
	SectionWheels      Section = "wheels"
	SectionPlanetTable Section = "planetTable"
	SectionRules       Section = "rules" // compatibility only
	SectionYogas       Section = "yogas"
	SectionAspects     Section = "aspects"
	SectionDasha       Section = "dasha"
	SectionTaksa       Section = "taksa"
)

// Sections lists every section in the order it is printed.
var Sections = []Section{
	SectionBasicInfo, SectionWheels, SectionPlanetTable, SectionRules,
	SectionYogas, SectionAspects, SectionDasha, SectionTaksa,
}

// Column is an optional column of the planet tables. The name of the planet is
// always shown.
type Column string

const (
	ColumnD1        Column = "D1"
	ColumnDegrees   Column = "degrees"
	ColumnD3        Column = "D3"
	ColumnD9        Column = "D9"
	ColumnNakshatra Column = "nakshatra" // นักษัตร, ฤกษ์ and บาท
	ColumnHouse     Column = "house"
	ColumnLordship  Column = "lordship"
	ColumnDignity   Column = "dignity"
)

// Columns lists every column in the order it is printed.
var Columns = []Column{
	ColumnD1, ColumnDegrees, ColumnD3, ColumnD9,
	ColumnNakshatra, ColumnHouse, ColumnLordship, ColumnDignity,
}

// Options chooses what the PDF, HTML and Markdown show. JSON and ICS are always
// complete. A nil list means everything, an empty one means nothing.
type Options struct {
	Sections []Section `json:"sections"`
	Columns  []Column  `json:"columns"`
	// Generated is the time the report is made. It decides which period is
	// marked as the current one. Zero means now.
	Generated time.Time `json:"generated"`
}

func (o Options) check() error {
	for _, s := range o.Sections {
		if !slices.Contains(Sections, s) {
			return badInput(fmt.Errorf("unknown section %q", s))
		}
	}
	for _, c := range o.Columns {
		if !slices.Contains(Columns, c) {
			return badInput(fmt.Errorf("unknown column %q", c))
		}
	}
	return nil
}

func (o Options) has(s Section) bool      { return o.Sections == nil || slices.Contains(o.Sections, s) }
func (o Options) hasColumn(c Column) bool { return o.Columns == nil || slices.Contains(o.Columns, c) }

func (o Options) now() time.Time {
	if o.Generated.IsZero() {
		return time.Now()
	}
	return o.Generated
}

// Report is one of Natal, Compatibility, Transit and Scan.
type Report interface {
	document() (document, error) // for HTML, PDF and Markdown
	payload() (any, error)       // for JSON
	fileBase() string            // file name without extension, not yet made safe
}

// Natal is the report of one birth chart.
type Natal struct {
	Chart   model.Chart
	Options Options
}

// Compatibility is the report of two birth charts.
type Compatibility struct {
	A, B    model.Chart
	Rules   []chart.Rule
	Aspects []model.Aspect // A of each aspect belongs to chart A, B to chart B
	Options Options
}

// SynastryOrb is the orb in degrees between two birth charts, as in the old app.
const SynastryOrb = 5.0

// NewCompatibility checks the Thai rules on two charts and finds the aspects between their
// planets. The lagnas are left out, as in the old app.
func NewCompatibility(a, b model.Chart, o Options) (Compatibility, error) {
	rules, err := chart.Compatibility(a, b)
	if err != nil {
		return Compatibility{}, badInput(err)
	}
	return Compatibility{
		A: a, B: b, Rules: rules, Options: o,
		Aspects: chart.CrossAspects(planetsOnly(a.D1.Placements), planetsOnly(b.D1.Placements), SynastryOrb),
	}, nil
}

// Transit is the report of one moment against a natal chart. Moment.Birth holds
// the date, place and timezone of the moment.
type Transit struct {
	Natal, Moment model.Chart
	// Placements are the transiting planets with houses from the natal lagna.
	Placements []model.Placement
	Aspects    []model.Aspect // A is the transiting body, B the natal one
	Options    Options
}

// NewTransit reads the planets of moment from the natal lagna and finds their
// aspects to the natal planets and lagna. orb is in degrees; 0 means the default
// orb of each angle. The lagna of the moment is not used.
func NewTransit(natal, moment model.Chart, orb float64, o Options) (Transit, error) {
	if err := checkChart(natal); err != nil {
		return Transit{}, err
	}
	if err := checkChart(moment); err != nil {
		return Transit{}, err
	}
	p := chart.HousesFrom(natal.D1.LagnaSign, planetsOnly(moment.D1.Placements))
	return Transit{
		Natal: natal, Moment: moment, Placements: p, Options: o,
		Aspects: chart.CrossAspects(p, natal.D1.Placements, orb),
	}, nil
}

// Scan is the report of the transit scanner, and the only one with ICS.
type Scan struct {
	Result  model.ScanResult
	Options Options
}

func planetsOnly(p []model.Placement) []model.Placement {
	return slices.DeleteFunc(slices.Clone(p), func(x model.Placement) bool { return x.Body == model.Lagna })
}

// Format is a kind of file.
type Format string

const (
	FormatPDF      Format = "pdf"
	FormatMarkdown Format = "md"
	FormatText     Format = "txt" // for the command line
	FormatJSON     Format = "json"
	FormatICS      Format = "ics" // Scan only
)

// Exporter writes reports. Work is a folder only this user can read, which it
// creates; the page a PDF is printed from stays there for some seconds, because
// the browser only reads files. Empty means the temp folder of the user.
type Exporter struct {
	Work string
}

// Write is Exporter.Write with the temp folder of the user.
func Write(ctx context.Context, path string, r Report, f Format) error {
	return Exporter{}.Write(ctx, path, r, f)
}

// Write makes a report and saves it. The file appears complete or not at all,
// and an existing file is only replaced on success.
func (e Exporter) Write(ctx context.Context, path string, r Report, f Format) error {
	if err := checkTarget(path); err != nil { // before the slow work
		return err
	}
	data, err := e.Bytes(ctx, r, f)
	if err != nil {
		return err
	}
	if err := ctx.Err(); err != nil {
		return stopped(err)
	}
	return WriteFile(path, data)
}

// WritePDF is Write for a PDF.
func WritePDF(ctx context.Context, path string, r Report) error {
	return Write(ctx, path, r, FormatPDF)
}

// Bytes is Exporter.Bytes with the temp folder of the user.
func Bytes(ctx context.Context, r Report, f Format) ([]byte, error) {
	return Exporter{}.Bytes(ctx, r, f)
}

// Bytes makes a report in memory.
func (e Exporter) Bytes(ctx context.Context, r Report, f Format) ([]byte, error) {
	if err := ctx.Err(); err != nil {
		return nil, stopped(err)
	}
	switch f {
	case FormatPDF:
		return e.pdf(ctx, r)
	case FormatMarkdown:
		return Markdown(r)
	case FormatText:
		return Text(r)
	case FormatJSON:
		return JSON(r)
	case FormatICS:
		if s, ok := r.(Scan); ok {
			return ICS(s)
		}
		return nil, badInput(fmt.Errorf("%T has no calendar format", r))
	}
	return nil, badInput(fmt.Errorf("unknown format %q", f))
}

// checkChart refuses a chart that would print as nonsense.
func checkChart(c model.Chart) error {
	if c.Moment.IsZero() {
		return badInput(fmt.Errorf("the chart has no moment"))
	}
	for _, d := range []model.Division{c.D1, c.D3, c.D9} {
		if len(d.Placements) != len(model.Planets)+1 || d.LagnaSign < 1 || d.LagnaSign > 12 {
			return badInput(fmt.Errorf("the %s wheel is not complete", d.Name))
		}
		for i, p := range d.Placements {
			want := model.Lagna
			if i > 0 {
				want = model.Planets[i-1]
			}
			if p.Body != want {
				return badInput(fmt.Errorf("%s stands where %s belongs in %s", p.Body, want, d.Name))
			}
			if err := checkPlacement(p); err != nil {
				return err
			}
		}
		for i, p := range d.Extras {
			if i >= len(model.Extras) || p.Body != model.Extras[i] {
				return badInput(fmt.Errorf("%s does not belong to the extra points of %s", p.Body, d.Name))
			}
			if err := checkPlacement(p); err != nil {
				return err
			}
		}
	}
	return nil
}

func checkPlacement(p model.Placement) error {
	if p.Sign < 1 || p.Sign > 12 || p.House < 1 || p.House > 12 || p.Nakshatra < 1 || p.Nakshatra > 27 ||
		!(p.DegreeInSign >= 0 && p.DegreeInSign < 30) || !(p.Longitude >= 0 && p.Longitude < 360) {
		return badInput(fmt.Errorf("%s has no valid position", p.Body))
	}
	return nil
}
