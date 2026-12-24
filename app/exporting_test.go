package main

import (
	"bytes"
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"testing"
	"time"

	"aetoxastro/internal/export"
	"aetoxastro/internal/model"
)

func requests(t *testing.T, a *App) map[string]ExportRequest {
	t.Helper()
	found, err := a.Scan(model.ScanRequest{Natal: somchai, From: morning, To: morning.AddDate(0, 3, 0), Bodies: []model.Body{model.Sun, model.Mars}})
	if err != nil {
		t.Fatal(err)
	}
	// As the UI does it: the result went through JSON and comes back.
	data, _ := json.Marshal(found)
	var back model.ScanResult
	if err := json.Unmarshal(data, &back); err != nil {
		t.Fatal(err)
	}
	options, err := a.ExportOptions()
	if err != nil {
		t.Fatal(err)
	}
	return map[string]ExportRequest{
		"natal":   {Report: "natal", A: somchai, Options: options},
		"compare": {Report: "compare", A: somchai, B: &somying, Options: options},
		"transit": {Report: "transit", A: somchai, At: &morning, Options: options},
		"scan":    {Report: "scan", Scan: &back, Options: options},
	}
}

func TestExportEverything(t *testing.T) {
	a, d := testApp(t)
	dir := t.TempDir()
	all := requests(t, a)
	for report, req := range all {
		for _, format := range []string{"md", "json", "ics", "pdf"} {
			if format == "ics" && report != "scan" {
				continue
			}
			t.Run(report+"/"+format, func(t *testing.T) {
				d.save = func(_, name string, filter fileFilter) (string, error) {
					if filepath.Ext(name) != "."+format || filter.pattern != "*."+format || !strings.Contains(name, "สมชาย") {
						t.Errorf("suggested %q with %+v", name, filter)
					}
					return filepath.Join(dir, name), nil
				}
				req.Format = format
				r, err := a.Export(req)
				if format == "pdf" && err != nil && strings.Contains(err.Error(), "Microsoft Edge") {
					t.Skip(err)
				}
				if err != nil || r.Cancelled {
					t.Fatalf("%+v, %v", r, err)
				}
				data, err := os.ReadFile(r.Path)
				if err != nil {
					t.Fatal(err)
				}
				switch format {
				case "md":
					if !bytes.Contains(data, []byte("สมชาย")) || !bytes.Contains(data, []byte("อาทิตย์")) {
						t.Errorf("%.300s", data)
					}
				case "json":
					var file map[string]any
					if err := json.Unmarshal(data, &file); err != nil || file["format"] != export.FormatName {
						t.Errorf("%v, %v", file["format"], err)
					}
					if report == "natal" { // all of ChartView, as the screen gets it
						v, err := a.Read(somchai)
						want, _ := json.Marshal(v)
						var shown map[string]any
						if err = errors.Join(err, json.Unmarshal(want, &shown)); err != nil || len(shown) < 4 {
							t.Fatal(err)
						}
						for key, value := range shown {
							if !reflect.DeepEqual(file[key], value) {
								t.Errorf("the file differs from the screen in %q", key)
							}
						}
					}
				case "ics":
					// The changes of the Taksa are whole days beside the events.
					if got := bytes.Count(data, []byte("DTSTART:")); got != len(req.Scan.Events) || got == 0 {
						t.Errorf("%d events in the calendar, %d found", got, len(req.Scan.Events))
					}
				case "pdf":
					if !bytes.HasPrefix(data, []byte("%PDF-")) || len(data) < 10_000 {
						t.Errorf("%d bytes, %.10q", len(data), data)
					}
				}
				if err := a.OpenFile(strings.ToUpper(r.Path)); err != nil {
					t.Error(err)
				}
				if err := a.ShowInFolder(r.Path); err != nil {
					t.Error(err)
				}
			})
		}
	}
	if len(d.opened) != len(d.revealed) || len(d.opened) < 9 {
		t.Errorf("opened %v, shown %v", d.opened, d.revealed)
	}
}

func TestExportPreview(t *testing.T) {
	a, d := testApp(t)
	d.save = func(string, string, fileFilter) (string, error) {
		t.Error("a preview asks for no file")
		return "", nil
	}
	for report, req := range requests(t, a) {
		for format, want := range map[string]string{"pdf": "<!doctype html>", "md": "# ", "json": "{", "ics": "BEGIN:VCALENDAR"} {
			req.Format = format
			text, err := a.ExportPreview(req)
			if format == "ics" && report != "scan" {
				wantError(t, report+" as a calendar", err, "ชนิดนี้ไม่ได้")
				continue
			}
			if err != nil || !strings.HasPrefix(strings.TrimSpace(text), want) || !strings.Contains(text, "สมชาย") {
				t.Errorf("%s/%s: %v, %.80q", report, format, err, text)
			}
		}
	}
	req := ExportRequest{Report: "natal", Format: "pdf", A: somchai, Options: ExportOptions{Sections: []string{"yogas"}}}
	text, err := a.ExportPreview(req)
	if err != nil || strings.Count(text, "<section data-part=") != 1 || !strings.Contains(text, `<section data-part="yogas">`) {
		t.Errorf("one section: %v", err)
	}
}

func TestExportDialog(t *testing.T) {
	a, d := testApp(t)
	req := ExportRequest{Report: "natal", Format: "md", A: somchai}
	dir := filepath.Join(t.TempDir(), "ดวง")
	os.Mkdir(dir, 0o700)
	var asked []string
	answer := func(path string, err error) {
		d.save = func(folder, _ string, _ fileFilter) (string, error) {
			asked = append(asked, folder)
			return path, err
		}
	}

	answer("", nil)
	if r, err := a.Export(req); err != nil || !r.Cancelled || r.Path != "" {
		t.Errorf("closed dialog: %+v, %v", r, err)
	}
	answer("", errors.New("x"))
	_, err := a.Export(req)
	wantError(t, "broken dialog", err, msgGeneral)

	answer(filepath.Join(dir, "ก"), nil) // no extension typed
	r, err := a.Export(req)
	if err != nil || r.Path != filepath.Join(dir, "ก.md") {
		t.Fatalf("%+v, %v", r, err)
	}
	_, err = a.Export(req) // Windows did not ask about ก.md
	wantError(t, "existing file", err, "มีไฟล์ชื่อนี้อยู่แล้ว")
	answer(filepath.Join(dir, "ก.md"), nil) // here it did
	if _, err := a.Export(req); err != nil {
		t.Error(err)
	}
	answer(filepath.Join(dir, "gone", "ข.md"), nil)
	_, err = a.Export(req)
	wantError(t, "no folder", err, "ไม่พบโฟลเดอร์")
	if got := strings.Join(asked, "|"); got != "||"+"|"+strings.Join([]string{dir, dir, dir}, "|") {
		t.Errorf("folders offered: %s", got)
	}

	// The folder is remembered by the next start, until it is gone.
	next := newApp(a.dir, d)
	defer next.shutdown()
	if next.exportFolder() != dir {
		t.Errorf("remembered %q", next.exportFolder())
	}
	wantError(t, "file of another session", next.OpenFile(r.Path), "เปิดได้เฉพาะไฟล์")
	os.Remove(r.Path)
	wantError(t, "deleted file", a.OpenFile(r.Path), "ไม่พบไฟล์นี้แล้ว")
	os.RemoveAll(dir)
	if a.exportFolder() != "" {
		t.Errorf("offers the missing folder %q", a.exportFolder())
	}
}

func TestExportOneAtATime(t *testing.T) {
	a, d := testApp(t)
	open, closeIt := make(chan struct{}), make(chan struct{})
	d.save = func(string, string, fileFilter) (string, error) {
		close(open)
		<-closeIt
		return "", nil
	}
	req := ExportRequest{Report: "natal", Format: "md", A: somchai}
	done := make(chan error)
	go func() {
		_, err := a.Export(req)
		done <- err
	}()
	<-open
	_, err := a.Export(req)
	wantError(t, "second export", err, "กำลังส่งออกไฟล์อยู่")
	close(closeIt)
	if err := <-done; err != nil {
		t.Error(err)
	}
}

func TestExportOptions(t *testing.T) {
	a, d := testApp(t)
	path := filepath.Join(t.TempDir(), "ก.md")
	d.save = func(string, string, fileFilter) (string, error) { return path, nil }
	text := func(o ExportOptions) string {
		if _, err := a.Export(ExportRequest{Report: "natal", Format: "md", A: somchai, Options: o}); err != nil {
			t.Fatal(err)
		}
		data, err := os.ReadFile(path)
		if err != nil {
			t.Fatal(err)
		}
		return string(data)
	}
	everything := text(ExportOptions{})
	taksaOnly := text(ExportOptions{Sections: []string{"taksa"}})
	if len(taksaOnly) >= len(everything)/2 || !strings.Contains(taksaOnly, "กาลกิณี") {
		t.Errorf("%d of %d bytes with one section", len(taksaOnly), len(everything))
	}
	_, err := a.Export(ExportRequest{Report: "natal", Format: "md", A: somchai, Options: ExportOptions{Sections: []string{"x"}}})
	wantError(t, "unknown section", err, "ส่งออกไม่ได้")

	// The export package writes its degrees itself.
	v, _ := a.Read(somchai)
	for _, r := range v.Rows {
		for _, want := range []string{r.Degree, r.Rerk, r.Nakshatra} {
			if !strings.Contains(everything, want) {
				t.Errorf("%s: the report has no %q", r.Name, want)
			}
		}
	}
}

// The transit report shows what TransitAt shows, also in the hour that comes
// twice when clocks go back.
func TestTransitReport(t *testing.T) {
	a, d := testApp(t)
	path := filepath.Join(t.TempDir(), "ก.json")
	d.save = func(string, string, fileFilter) (string, error) { return path, nil }
	abroad := with(somchai, func(b *model.BirthData) { b.Lat, b.Lon, b.Timezone = 40.71, -74, "America/New_York" })
	for _, at := range []time.Time{morning, time.Date(2026, 11, 1, 6, 30, 0, 0, time.UTC)} {
		if _, err := a.Export(ExportRequest{Report: "transit", Format: "json", A: abroad, At: &at}); err != nil {
			t.Fatal(err)
		}
		data, err := os.ReadFile(path)
		if err != nil {
			t.Fatal(err)
		}
		var file export.TransitFile
		if err := json.Unmarshal(data, &file); err != nil {
			t.Fatal(err)
		}
		screen, err := a.TransitAt(abroad, at)
		if err != nil {
			t.Fatal(err)
		}
		got, _ := json.Marshal([]any{file.Moment.Moment, file.Placements, file.Aspects})
		want, _ := json.Marshal([]any{screen.Moment, screen.Placements, screen.Aspects})
		if !bytes.Equal(got, want) {
			t.Errorf("%s: the file and the screen differ\n%s\n%s", at, got, want)
		}
	}
}

func TestCancelExport(t *testing.T) {
	a, d := testApp(t)
	a.CancelExport() // nothing runs: no harm

	path := filepath.Join(t.TempDir(), "ดวง.pdf")
	if err := os.WriteFile(path, []byte("old"), 0o600); err != nil {
		t.Fatal(err)
	}
	d.save = func(string, string, fileFilter) (string, error) {
		a.CancelExport()
		return path, nil
	}
	req := ExportRequest{Report: "natal", Format: "pdf", A: somying}
	if _, err := a.Export(req); err == nil || err.Error() != "ยกเลิกการส่งออกแล้ว" {
		t.Fatalf("err = %v", err)
	}
	if data, _ := os.ReadFile(path); string(data) != "old" {
		t.Error("the existing file was changed")
	}

	// The next export is not affected.
	d.save = func(string, string, fileFilter) (string, error) { return path + ".json", nil }
	req.Format = "json"
	if _, err := a.Export(req); err != nil {
		t.Fatal(err)
	}
}
