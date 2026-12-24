package export

import (
	"bytes"
	"encoding/json"
	"fmt"
	"time"

	"aetoxastro/internal/chart"
	"aetoxastro/internal/model"
	"aetoxastro/internal/taksa"
	"aetoxastro/internal/view"
)

// FormatName and FormatVersion open every JSON file. The version goes up when a
// field changes its meaning or goes away.
const (
	FormatName    = "aetoxastro-export"
	FormatVersion = 2 // 2: compatibility has rules instead of score
)

// FileHeader is at the top of every JSON file. Years are CE and times ISO 8601.
type FileHeader struct {
	Format    string    `json:"format"`
	Version   int       `json:"version"`
	Report    string    `json:"report"` // natal, compatibility, transit or scan
	Generated time.Time `json:"generated"`
}

// ChartDetails is what the screen shows of a chart beside the chart itself.
type ChartDetails struct {
	TanuSet     chart.TanuSet  `json:"tanuSet"`
	LifePeriods []taksa.Period `json:"lifePeriods"` // ทักษาเสวยอายุ, ages in years
	Rows        []view.Row     `json:"rows"`        // the planet table of D1 in Thai, lagna first
	Divided     view.Divided   `json:"divided"`     // the same for D3 and D9
	Tables      view.Tables    `json:"tables"`      // D1, D3 and D9 as tables in Thai
}

func detailsOf(c model.Chart) (ChartDetails, error) {
	v, err := view.Of(c)
	if err != nil {
		return ChartDetails{}, badInput(err)
	}
	return ChartDetails{v.TanuSet, v.LifePeriods, v.Rows, v.Divided, v.Tables}, nil
}

// The JSON files, one type for each report.
type (
	NatalFile struct {
		FileHeader
		Chart model.Chart `json:"chart"`
		ChartDetails
	}
	CompatibilityFile struct {
		FileHeader
		A       model.Chart    `json:"a"`
		B       model.Chart    `json:"b"`
		Rules   []chart.Rule   `json:"rules"`
		Aspects []model.Aspect `json:"aspects"`

		DetailsA ChartDetails `json:"detailsA"`
		DetailsB ChartDetails `json:"detailsB"`
	}
	TransitFile struct {
		FileHeader
		Natal      model.Chart       `json:"natal"`
		Moment     model.Chart       `json:"moment"`
		Placements []model.Placement `json:"placements"` // houses from the natal lagna
		Aspects    []model.Aspect    `json:"aspects"`

		NatalDetails ChartDetails `json:"natalDetails"`
	}
	ScanFile struct {
		FileHeader
		Result model.ScanResult `json:"result"`
		Taksa  []taksa.Change   `json:"taksa"` // what runs at the start, then every change
	}
)

func header(report string, o Options) FileHeader {
	return FileHeader{FormatName, FormatVersion, report, o.now().UTC().Truncate(time.Second)}
}

func (r Natal) payload() (any, error) {
	if err := prepare(r.Options, r.Chart); err != nil {
		return nil, err
	}
	d, err := detailsOf(r.Chart)
	return NatalFile{header("natal", r.Options), r.Chart, d}, err
}

func (r Compatibility) payload() (any, error) {
	if err := prepare(r.Options, r.A, r.B); err != nil {
		return nil, err
	}
	a, err := detailsOf(r.A)
	if err != nil {
		return nil, err
	}
	b, err := detailsOf(r.B)
	return CompatibilityFile{header("compatibility", r.Options), r.A, r.B, r.Rules, r.Aspects, a, b}, err
}

func (r Transit) payload() (any, error) {
	if err := prepare(r.Options, r.Natal, r.Moment); err != nil {
		return nil, err
	}
	d, err := detailsOf(r.Natal)
	return TransitFile{header("transit", r.Options), r.Natal, r.Moment, r.Placements, r.Aspects, d}, err
}

func (r Scan) payload() (any, error) {
	if err := r.check(); err != nil {
		return nil, err
	}
	t, err := r.taksa()
	return ScanFile{header("scan", r.Options), r.Result, t.changes}, err
}

// JSON writes everything in the report, whatever sections were chosen.
func JSON(r Report) ([]byte, error) {
	v, err := r.payload()
	if err != nil {
		return nil, err
	}
	var b bytes.Buffer
	e := json.NewEncoder(&b)
	e.SetEscapeHTML(false) // keep names readable; the file is not put in a page
	e.SetIndent("", "  ")
	if err := e.Encode(v); err != nil {
		return nil, badInput(fmt.Errorf("json: %w", err))
	}
	return b.Bytes(), nil
}
