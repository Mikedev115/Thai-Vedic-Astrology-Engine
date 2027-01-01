package main

import (
	"context"
	"encoding/json"
	"errors"
	"io/fs"
	"os"
	"path/filepath"
	"strings"

	"aetoxastro/internal/apicore"
	"aetoxastro/internal/export"
)

// ExportOptions chooses what PDF and Markdown show, with the names of
// internal/export. A missing list means everything.
type ExportOptions = apicore.ExportOptions

// ExportRequest says what to export.
type ExportRequest = apicore.ExportRequest

// ExportResult says where the file is.
type ExportResult = apicore.ExportResult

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

func textsOf[T ~string](list []T) []string { return apicore.TextsOf(list) }

func formatOf(req ExportRequest) (export.Format, error) { return apicore.FormatOf(req) }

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

func reportOf(req ExportRequest) (export.Report, error) { return apicore.ReportOf(req) }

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
