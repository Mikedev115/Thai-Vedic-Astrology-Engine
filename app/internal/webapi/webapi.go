// Package webapi is the part of the service the WebAssembly build exposes to
// the page. It is plain Go, with no syscall/js, so its tests run on a desktop.
// The errors it returns are the typed errors of the inner packages, which
// apicore.Translate turns into Thai sentences.
package webapi

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	"aetoxastro/internal/apicore"
	"aetoxastro/internal/engine"
	"aetoxastro/internal/export"
	"aetoxastro/internal/model"
	"aetoxastro/internal/places"
	"aetoxastro/internal/reading"
	"aetoxastro/internal/scan"
	"aetoxastro/internal/taksa"
)

const (
	maxPath   = 1000                     // moments of one SkyPath, or days of SkyPaces
	maxEvents = 2 * 366 * 24 * time.Hour // the longest period of one SkyEvents
	maxPlaces = 20                       // places one search returns
)

// online is shared by every search, with the rate limit and cache of places.
var online = places.NewOnline()

// Names returns the Thai names, for the UI to read once at the start.
func Names() apicore.Names { return apicore.AllNames() }

// Read calculates one chart and saves nothing.
func Read(b model.BirthData) (apicore.ChartView, error) {
	if err := apicore.CheckText(b.Name, b.Place); err != nil {
		return apicore.ChartView{}, err
	}
	return apicore.Read(b)
}

// Compare reads the compatibility of two people.
func Compare(first, second model.BirthData) (apicore.CompareView, error) {
	if err := apicore.CheckText(first.Name, first.Place, second.Name, second.Place); err != nil {
		return apicore.CompareView{}, err
	}
	return apicore.Compare(first, second)
}

// TransitAt reads the sky of one moment on the houses of a natal chart.
func TransitAt(natal model.BirthData, at time.Time) (scan.Transit, error) {
	c, err := reading.Of(natal)
	if err != nil {
		return scan.Transit{}, apicore.About("ดวงกำเนิด", err)
	}
	return scan.At(c, at)
}

// SkyAt reads the sky of one moment without anybody's chart: no houses and no
// aspects.
func SkyAt(at time.Time) (scan.Transit, error) { return scan.Sky(at) }

// SkyPath gives the longitudes of the planets, in model.Planets order, at count
// moments that are minutes apart.
func SkyPath(from time.Time, minutes, count int) ([][]float64, error) {
	if minutes < 1 || minutes > 7*24*60 || count < 1 || count > maxPath {
		return nil, fmt.Errorf("SkyPath: %d steps of %d minutes", count, minutes)
	}
	return scan.Path(from, time.Duration(minutes)*time.Minute, count)
}

// SkyPaces says for count days in a row how each planet moves, in model.Planets
// order: usual, back, slow or fast, by Suriyayat.
func SkyPaces(from time.Time, count int) ([][]model.Pace, error) {
	if count < 1 || count > maxPath {
		return nil, fmt.Errorf("SkyPaces: %d days", count)
	}
	return scan.Paces(from, count)
}

// SkyEvents finds every event of a short period without anybody's chart.
func SkyEvents(from, to time.Time) ([]model.TransitEvent, error) {
	if to.Sub(from) > maxEvents {
		return nil, scan.ErrTooLong
	}
	r, err := scan.Run(context.Background(), model.ScanRequest{From: from, To: to, Bodies: model.Planets}, nil)
	return r.Events, err
}

// Scan finds the transit events of a period. onProgress is called with rising
// values from 0 to 1, at most about once per hundredth and always at the end.
// A cancelled ctx ends the scan with context.Canceled.
func Scan(ctx context.Context, req model.ScanRequest, onProgress func(float64)) (model.ScanResult, error) {
	if err := apicore.CheckText(req.Natal.Name, req.Natal.Place); err != nil {
		return model.ScanResult{}, err
	}
	shown := -1.0
	result, err := scan.Run(ctx, req, func(done float64) {
		if done >= 1 || done-shown >= 0.01 { // no flood of events
			shown = done
			if onProgress != nil {
				onProgress(done)
			}
		}
	})
	if err == nil { // cancelled in the last moment
		err = ctx.Err()
	}
	return result, err
}

// CheckName sorts the letters of a name into the Taksa places of a birth.
func CheckName(name string, b model.BirthData) (taksa.NameCheck, error) {
	if err := apicore.CheckText(name); err != nil {
		return taksa.NameCheck{}, err
	}
	if strings.TrimSpace(name) == "" {
		return taksa.NameCheck{}, apicore.NameError()
	}
	c, err := reading.Of(b)
	if err != nil {
		return taksa.NameCheck{}, err
	}
	return taksa.CheckName(name, *c.Taksa), nil
}

// ZoneOffsets lists every offset of a timezone in time order, from the same
// data that the charts are calculated with.
func ZoneOffsets(timezone string) ([]apicore.ZoneOffset, error) {
	found, err := engine.Offsets(timezone)
	if err != nil {
		return nil, err
	}
	out := make([]apicore.ZoneOffset, len(found))
	for i, o := range found {
		out[i] = apicore.ZoneOffset{From: o.From.Unix(), Seconds: o.Seconds}
	}
	return out, nil
}

// AllPlaces lists every place of Thailand that comes with the app.
func AllPlaces() []apicore.Place { return apicore.PlaceList(places.All()) }

// Places searches the places of Thailand that come with the app.
func Places(query string) ([]apicore.Place, error) {
	if err := apicore.CheckText(query); err != nil {
		return nil, err
	}
	return apicore.PlaceList(places.Search(query, maxPlaces)), nil
}

// PlacesOnline searches the whole world with OpenStreetMap.
func PlacesOnline(ctx context.Context, query string) ([]apicore.Place, error) {
	if err := apicore.CheckText(query); err != nil {
		return nil, err
	}
	if strings.TrimSpace(query) == "" {
		return nil, apicore.Say("กรุณาพิมพ์ชื่อสถานที่")
	}
	found, err := online.Search(ctx, query)
	return apicore.PlaceList(found), err
}

// ExportOptions returns the default options, everything switched on.
func ExportOptions() apicore.ExportOptions {
	return apicore.ExportOptions{
		Sections: apicore.TextsOf(export.Sections),
		Columns:  apicore.TextsOf(export.Columns),
	}
}

// ExportPreview returns what ExportContent would write, in text: the HTML page
// of a PDF, or the text of any other format.
func ExportPreview(req apicore.ExportRequest) (string, error) {
	format, err := apicore.FormatOf(req)
	if err != nil {
		return "", err
	}
	report, err := apicore.ReportOf(req)
	if err != nil {
		return "", err
	}
	data, err := export.Preview(report, format)
	return string(data), err
}

// ExportContent makes the file of a request in memory. A PDF is not built here:
// the Android app prints the preview page instead.
func ExportContent(req apicore.ExportRequest) (name, mimeType string, data []byte, err error) {
	format, err := apicore.FormatOf(req)
	if err != nil {
		return "", "", nil, err
	}
	report, err := apicore.ReportOf(req)
	if err != nil {
		return "", "", nil, err
	}
	switch format {
	case export.FormatMarkdown:
		data, err = export.Markdown(report)
		mimeType = "text/markdown; charset=utf-8"
	case export.FormatJSON:
		data, err = export.JSON(report)
		mimeType = "application/json"
	case export.FormatICS:
		// Known before any slow work, as in the desktop export.
		if req.Scan == nil || len(req.Scan.Events) == 0 {
			return "", "", nil, &export.Error{Kind: export.NoEvents}
		}
		scanReport, ok := report.(export.Scan)
		if !ok {
			return "", "", nil, &export.Error{Kind: export.BadInput, Err: errors.New("the report is not a scan")}
		}
		data, err = export.ICS(scanReport)
		mimeType = "text/calendar; charset=utf-8"
	case export.FormatPDF:
		return "", "", nil, apicore.Say("PDF ทำผ่านหน้าพิมพ์ของ Android")
	}
	if err != nil {
		return "", "", nil, err
	}
	return export.FileName(report, format), mimeType, data, nil
}
