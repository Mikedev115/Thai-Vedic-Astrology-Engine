package main

import (
	"context"
	"encoding/json"
	"errors"
	"io/fs"
	"os"
	"path/filepath"
	"strings"
	"time"

	"aetoxastro/internal/chart"
	"aetoxastro/internal/engine"
	"aetoxastro/internal/export"
	"aetoxastro/internal/model"
	"aetoxastro/internal/reading"
)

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

var fileFilters = map[export.Format]fileFilter{
	export.FormatPDF:      {"เอกสาร PDF (*.pdf)", "*.pdf"},
	export.FormatMarkdown: {"ข้อความ Markdown (*.md)", "*.md"},
	export.FormatJSON:     {"ข้อมูล JSON (*.json)", "*.json"},
	export.FormatICS:      {"ปฏิทิน iCalendar (*.ics)", "*.ics"},
}

// ExportOptions returns the default options, everything switched on.
func (a *App) ExportOptions() (ExportOptions, error) {
	return call(a, "ExportOptions", func() (ExportOptions, error) {
		return ExportOptions{Sections: textsOf(export.Sections), Columns: textsOf(export.Columns)}, nil
	})
}

func textsOf[T ~string](list []T) []string {
	out := make([]string, len(list))
	for i, x := range list {
		out[i] = string(x)
	}
	return out
}

func namesOf[T ~string](list []string) []T {
	if list == nil {
		return nil // everything, while an empty list means nothing
	}
	out := make([]T, len(list))
	for i, x := range list {
		out[i] = T(x)
	}
	return out
}

func formatOf(req ExportRequest) (export.Format, error) {
	format := export.Format(req.Format)
	if _, ok := fileFilters[format]; !ok || format == export.FormatICS && req.Report != "scan" {
		return "", say("ส่งออกเป็นไฟล์ชนิดนี้ไม่ได้")
	}
	return format, nil
}

// ExportPreview returns what Export would write, without a file: the page a PDF
// is printed from, or the text of any other format.
func (a *App) ExportPreview(req ExportRequest) (string, error) {
	return call(a, "ExportPreview", func() (string, error) {
		format, err := formatOf(req)
		if err != nil {
			return "", err
		}
		report, err := reportOf(req)
		if err != nil {
			return "", err
		}
		data, err := export.Preview(report, format)
		return string(data), err
	})
}

// Export asks where to save a report and writes it.
func (a *App) Export(req ExportRequest) (ExportResult, error) {
	return call(a, "Export", func() (ExportResult, error) {
		if !a.exporting.TryLock() {
			return ExportResult{}, say("กำลังส่งออกไฟล์อยู่ กรุณารอสักครู่")
		}
		defer a.exporting.Unlock()
		ctx, cancel := context.WithCancel(a.ctx)
		a.setCancelExport(cancel)
		defer func() {
			a.setCancelExport(nil)
			cancel()
		}()

		format, err := formatOf(req)
		if err != nil {
			return ExportResult{}, err
		}
		report, err := reportOf(req)
		if err != nil {
			return ExportResult{}, err
		}
		// Known before the user has chosen a file name for nothing.
		if format == export.FormatICS && len(req.Scan.Events) == 0 {
			return ExportResult{}, &export.Error{Kind: export.NoEvents}
		}

		path, err := a.ui.askSave(a.exportFolder(), export.FileName(report, format), fileFilters[format])
		if err != nil {
			return ExportResult{}, err
		}
		if path == "" {
			return ExportResult{Cancelled: true}, nil
		}
		// The dialog adds the extension, but the user can still type another.
		if ext := "." + string(format); !strings.EqualFold(filepath.Ext(path), ext) {
			path += ext
			if _, err := os.Lstat(path); err == nil { // the dialog did not ask about this one
				return ExportResult{}, say("มีไฟล์ชื่อนี้อยู่แล้ว กรุณาตั้งชื่ออื่น")
			}
		}
		done, err := a.startWriting()
		if err != nil {
			return ExportResult{}, err
		}
		defer done()
		if err := a.exporter.Write(ctx, path, report, format); err != nil {
			return ExportResult{}, err
		}
		a.filesMu.Lock()
		a.files[fileKey(path)] = true
		a.filesMu.Unlock()
		a.keepExportFolder(filepath.Dir(path))
		return ExportResult{Path: path}, nil
	})
}

// CancelExport stops the running export, which then fails with ยกเลิกการส่งออกแล้ว and
// leaves an existing file as it was.
func (a *App) CancelExport() {
	a.exportMu.Lock()
	defer a.exportMu.Unlock()
	if a.cancelExport != nil {
		a.cancelExport()
	}
}

func (a *App) setCancelExport(cancel context.CancelFunc) {
	a.exportMu.Lock()
	defer a.exportMu.Unlock()
	a.cancelExport = cancel
}

func reportOf(req ExportRequest) (export.Report, error) {
	o := export.Options{
		Sections: namesOf[export.Section](req.Options.Sections),
		Columns:  namesOf[export.Column](req.Options.Columns),
	}
	missing := &export.Error{Kind: export.BadInput, Err: errors.New("part of the request is missing")}
	if req.Report == "scan" {
		if req.Scan == nil {
			return nil, missing
		}
		return export.Scan{Result: *req.Scan, Options: o}, nil
	}

	if err := checkText(req.A.Name, req.A.Place); err != nil {
		return nil, err
	}
	first, err := reading.Of(req.A)
	if err != nil {
		if req.Report == "compare" {
			err = about("ดวงที่หนึ่ง", err)
		}
		return nil, err
	}
	switch req.Report {
	case "natal":
		return export.Natal{Chart: first, Options: o}, nil
	case "compare":
		if req.B == nil {
			return nil, missing
		}
		if err := checkText(req.B.Name, req.B.Place); err != nil {
			return nil, err
		}
		second, err := reading.Of(*req.B)
		if err != nil {
			return nil, about("ดวงที่สอง", err)
		}
		return export.NewCompatibility(first, second, o)
	case "transit":
		if req.At == nil {
			return nil, missing
		}
		sky, err := skyOf(req.A, *req.At)
		if err != nil {
			return nil, err
		}
		return export.NewTransit(first, sky, 0, o) // 0 is the orb of scan.At too
	}
	return nil, say("ไม่รู้จักรายงานชนิดนี้")
}

// skyOf is the chart of a moment in the birth timezone. It does not go through
// the clock time, which is ambiguous in the hour when clocks go back.
func skyOf(natal model.BirthData, at time.Time) (model.Chart, error) {
	loc, err := time.LoadLocation(natal.Timezone)
	if err != nil {
		return model.Chart{}, err
	}
	pos, err := engine.Positions(at)
	if err != nil {
		return model.Chart{}, err
	}
	lagna, err := engine.Lagna(at, natal.Lat, natal.Lon)
	if err != nil {
		return model.Chart{}, err
	}
	local := at.In(loc)
	return chart.Build(model.BirthData{
		Year: local.Year(), Month: int(local.Month()), Day: local.Day(), Hour: local.Hour(), Minute: local.Minute(),
		Lat: natal.Lat, Lon: natal.Lon, Timezone: natal.Timezone,
	}, at.UTC(), lagna, pos)
}

// OpenFile opens a file exported in this session with its usual program.
func (a *App) OpenFile(path string) error {
	return do(a, "OpenFile", func() error { return a.withExported(path, a.ui.open) })
}

// ShowInFolder shows a file exported in this session in Explorer.
func (a *App) ShowInFolder(path string) error {
	return do(a, "ShowInFolder", func() error { return a.withExported(path, a.ui.reveal) })
}

func (a *App) withExported(path string, use func(string) error) error {
	path = filepath.Clean(path)
	a.filesMu.Lock()
	ours := a.files[fileKey(path)]
	a.filesMu.Unlock()
	if !ours {
		return say("เปิดได้เฉพาะไฟล์ที่ส่งออกหลังเปิดโปรแกรมครั้งนี้")
	}
	if _, err := os.Stat(path); errors.Is(err, fs.ErrNotExist) {
		return say("ไม่พบไฟล์นี้แล้ว อาจถูกย้ายหรือลบไป")
	}
	return use(path)
}

// fileKey is the same for every spelling Windows takes as the same path.
func fileKey(path string) string { return strings.ToLower(filepath.Clean(path)) }

// settings is what the app remembers by itself.
type settings struct {
	ExportFolder string `json:"exportFolder"`
}

func (a *App) settingsPath() string { return filepath.Join(a.dir, "settings.json") }

// exportFolder is the folder of the last export, or "" for the choice of
// Windows. A folder that is gone would make the dialog fail.
func (a *App) exportFolder() string {
	var s settings
	data, err := os.ReadFile(a.settingsPath())
	if err != nil || json.Unmarshal(data, &s) != nil {
		return ""
	}
	if info, err := os.Stat(s.ExportFolder); err != nil || !info.IsDir() {
		return ""
	}
	return s.ExportFolder
}

func (a *App) keepExportFolder(dir string) {
	if err := a.writeOwn(a.settingsPath(), settings{ExportFolder: dir}); err != nil { // the export itself is done
		a.log.failure("settings", err)
	}
}
