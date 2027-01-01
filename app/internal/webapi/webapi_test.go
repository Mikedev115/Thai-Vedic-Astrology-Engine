package webapi

import (
	"bytes"
	"context"
	"encoding/json"
	"strings"
	"testing"
	"time"
	"unicode"

	"aetoxastro/internal/apicore"
	"aetoxastro/internal/export"
	"aetoxastro/internal/model"
)

var (
	somchai = model.BirthData{
		Name: "สมชาย กล้าทดสอบ", Year: 1988, Month: 3, Day: 10, Hour: 6, Minute: 30,
		Lat: 16.2067, Lon: 104.555, Place: "เลิงนกทา", Timezone: "Asia/Bangkok",
	}
	somying = model.BirthData{
		Name: "สมหญิง ตัวอย่างดี", Year: 1992, Month: 7, Day: 25, Hour: 8, Minute: 20,
		Lat: 18.79, Lon: 98.984, Place: "เมืองเชียงใหม่", Timezone: "Asia/Bangkok",
	}
	morning = time.Date(2026, 12, 24, 2, 30, 0, 0, time.UTC)
)

func with(b model.BirthData, change func(*model.BirthData)) model.BirthData {
	change(&b)
	return b
}

// thaiText translates err and checks that it is a sentence the UI can show.
func thaiText(t *testing.T, err error) string {
	t.Helper()
	if err == nil {
		t.Fatal("expected an error")
	}
	text, _ := apicore.Translate(err)
	if !strings.ContainsFunc(text, func(r rune) bool { return unicode.Is(unicode.Thai, r) }) || strings.Contains(text, "\n") {
		t.Errorf("not a Thai sentence: %q", text)
	}
	return text
}

func TestNames(t *testing.T) {
	n := Names()
	if len(n.Signs) != 12 || len(n.Houses) != 12 || len(n.Nakshatras) != 27 || len(n.Rerks) != 9 {
		t.Fatalf("wrong number of names: %d signs, %d houses, %d nakshatras, %d rerks",
			len(n.Signs), len(n.Houses), len(n.Nakshatras), len(n.Rerks))
	}
	for _, body := range append([]model.Body{model.Lagna}, model.Planets...) {
		if n.Bodies[body] == "" || n.Numerals[body] == "" {
			t.Errorf("%s has no name: %q %q", body, n.Bodies[body], n.Numerals[body])
		}
	}
	if n.Numerals[model.Lagna] != "ลั" || len(n.Bodies) != 14 || len(n.Numerals) != 14 {
		t.Errorf("bodies %v, numerals %v", n.Bodies, n.Numerals)
	}
	for _, body := range model.Extras {
		if n.Bodies[body] == "" || n.Numerals[body] == "" {
			t.Errorf("extra %s has no name", body)
		}
	}
}

// Read must give the same answer as the desktop read() that apicore now holds.
func TestReadMatchesDesktop(t *testing.T) {
	got, err := Read(somchai)
	if err != nil {
		t.Fatal(err)
	}
	want, err := apicore.Read(somchai)
	if err != nil {
		t.Fatal(err)
	}
	gotJSON, err := json.Marshal(got)
	if err != nil {
		t.Fatal(err)
	}
	wantJSON, err := json.Marshal(want)
	if err != nil {
		t.Fatal(err)
	}
	if !bytes.Equal(gotJSON, wantJSON) {
		t.Errorf("Read differs from the desktop result")
	}
	if got.Chart.Birth != somchai || len(got.Chart.D1.Placements) != len(model.Planets)+1 || len(got.Rows) == 0 {
		t.Errorf("empty or wrong chart: birth %+v, %d placements, %d rows",
			got.Chart.Birth, len(got.Chart.D1.Placements), len(got.Rows))
	}
}

func TestErrorTexts(t *testing.T) {
	long := strings.Repeat("ก", 201)
	bodies := []model.Body{model.Sun, model.Sun}
	scanReq := model.ScanRequest{Natal: somchai, From: morning, To: morning.AddDate(0, 1, 0), Bodies: bodies}
	_, scanErr := Scan(context.Background(), scanReq, nil)
	cancelCtx, cancel := context.WithCancel(context.Background())
	cancel()
	_, cancelErr := Scan(cancelCtx, model.ScanRequest{Natal: somchai, From: morning, To: morning.AddDate(0, 1, 0), Bodies: []model.Body{model.Sun}}, nil)

	cases := map[string]struct {
		err  error
		want string
	}{
		"date": {
			func() error { _, err := Read(with(somchai, func(b *model.BirthData) { b.Day = 32 })); return err }(),
			"วันที่หรือเวลาไม่ถูกต้อง",
		},
		"no name": {
			func() error { _, err := CheckName(" ", somchai); return err }(),
			"กรุณาใส่ชื่อ",
		},
		"year range": {
			func() error { _, err := Read(with(somchai, func(b *model.BirthData) { b.Year = 2531 })); return err }(),
			"พ.ศ. 2143 ถึง 2943",
		},
		"duplicate body": {scanErr, "เลือกดาวซ้ำกัน"},
		"long text": {
			func() error { _, err := Read(with(somchai, func(b *model.BirthData) { b.Name = long })); return err }(),
			"ยาวเกินไป",
		},
		"cancelled": {cancelErr, "ยกเลิกแล้ว"},
	}
	for name, c := range cases {
		if text := thaiText(t, c.err); !strings.Contains(text, c.want) {
			t.Errorf("%s: %q, want %q", name, text, c.want)
		}
	}
	// An error with no Thai text at all still becomes the general sentence.
	if text, unexpected := apicore.Translate(&export.Error{Kind: export.Kind("unknown")}); text != apicore.MsgGeneral || !unexpected {
		t.Errorf("unknown error: %q, %v", text, unexpected)
	}
}

func TestExportPreview(t *testing.T) {
	req := apicore.ExportRequest{Report: "natal", Format: "md", A: somchai}
	text, err := ExportPreview(req)
	if err != nil {
		t.Fatal(err)
	}
	if !strings.HasPrefix(text, "# ") || !strings.Contains(text, somchai.Name) {
		t.Errorf("preview: %.120q", text)
	}
	req.Format = "pdf"
	page, err := ExportPreview(req)
	if err != nil {
		t.Fatal(err)
	}
	if !strings.HasPrefix(strings.TrimSpace(page), "<!doctype html>") {
		t.Errorf("PDF preview is not a page: %.80q", page)
	}
	req.Format = "ics"
	if _, err := ExportPreview(req); thaiText(t, err) != "ส่งออกเป็นไฟล์ชนิดนี้ไม่ได้" {
		t.Errorf("ICS of a natal chart: %v", err)
	}
}

func TestExportContent(t *testing.T) {
	req := apicore.ExportRequest{Report: "natal", Format: "md", A: somchai, Options: ExportOptions()}
	name, mime, data, err := ExportContent(req)
	if err != nil {
		t.Fatal(err)
	}
	if !strings.HasSuffix(name, ".md") || mime != "text/markdown; charset=utf-8" || len(data) == 0 ||
		!bytes.Contains(data, []byte(somchai.Name)) {
		t.Errorf("md: %q %q %d bytes", name, mime, len(data))
	}

	req.Format = "json"
	name, mime, data, err = ExportContent(req)
	if err != nil {
		t.Fatal(err)
	}
	var file map[string]any
	if err := json.Unmarshal(data, &file); err != nil || !strings.HasSuffix(name, ".json") || mime != "application/json" || len(file) == 0 {
		t.Errorf("json: %q %q, %v, %v", name, mime, err, file)
	}

	scanResult, err := Scan(context.Background(), model.ScanRequest{
		Natal: somchai, From: morning, To: morning.AddDate(0, 2, 0), Bodies: []model.Body{model.Sun, model.Mars},
	}, nil)
	if err != nil || len(scanResult.Events) == 0 {
		t.Fatalf("scan: %d events, %v", len(scanResult.Events), err)
	}
	req = apicore.ExportRequest{Report: "scan", Format: "ics", Scan: &scanResult, Options: ExportOptions()}
	name, mime, data, err = ExportContent(req)
	if err != nil {
		t.Fatal(err)
	}
	if !strings.HasSuffix(name, ".ics") || mime != "text/calendar; charset=utf-8" || !bytes.HasPrefix(data, []byte("BEGIN:VCALENDAR")) {
		t.Errorf("ics: %q %q %.60q", name, mime, data)
	}

	empty := apicore.ExportRequest{Report: "scan", Format: "ics", Scan: &model.ScanResult{}}
	_, _, _, err = ExportContent(empty)
	if export.KindOf(err) != export.NoEvents {
		t.Errorf("empty ICS: %v", err)
	}
	if text := thaiText(t, err); !strings.Contains(text, "ไม่มีเหตุการณ์") {
		t.Errorf("empty ICS text: %q", text)
	}

	req.Format = "pdf"
	_, _, _, err = ExportContent(req)
	if text := thaiText(t, err); !strings.Contains(text, "PDF") || !strings.Contains(text, "หน้าพิมพ์") {
		t.Errorf("pdf: %q", text)
	}
}

func TestScanProgress(t *testing.T) {
	var seen []float64
	result, err := Scan(context.Background(), model.ScanRequest{
		Natal: somchai, From: morning, To: morning.AddDate(0, 2, 0), Bodies: []model.Body{model.Sun},
	}, func(done float64) { seen = append(seen, done) })
	if err != nil || len(result.Events) == 0 {
		t.Fatalf("%d events, %v", len(result.Events), err)
	}
	if len(seen) < 2 || seen[0] != 0 || seen[len(seen)-1] != 1 {
		t.Errorf("progress %v", seen)
	}
	for i := 1; i < len(seen); i++ {
		if seen[i] < seen[i-1] {
			t.Errorf("progress goes back: %v", seen)
		}
	}
}

func TestSkyAndPlaces(t *testing.T) {
	sky, err := SkyAt(morning)
	if err != nil || len(sky.Placements) != len(model.Planets) {
		t.Fatalf("%d placements, %v", len(sky.Placements), err)
	}
	if path, err := SkyPath(morning, 60, 2); err != nil || len(path) != 2 {
		t.Errorf("SkyPath: %v, %v", path, err)
	}
	if _, err := SkyPath(morning, 0, 2); err == nil {
		t.Error("SkyPath accepted zero minutes")
	}
	if paces, err := SkyPaces(morning, 2); err != nil || len(paces) != 2 {
		t.Errorf("SkyPaces: %v, %v", paces, err)
	}
	if events, err := SkyEvents(morning, morning.AddDate(0, 1, 0)); err != nil || len(events) == 0 {
		t.Errorf("SkyEvents: %d events, %v", len(events), err)
	}
	if _, err := SkyEvents(morning, morning.AddDate(3, 0, 0)); thaiText(t, err) != "ช่วงเวลายาวเกินไป ค้นหาได้ครั้งละไม่เกิน 120 ปี" {
		t.Errorf("long SkyEvents: %v", err)
	}

	zones, err := ZoneOffsets("Asia/Bangkok")
	if err != nil || len(zones) == 0 {
		t.Errorf("ZoneOffsets: %v, %v", zones, err)
	}
	if _, err := ZoneOffsets("x"); thaiText(t, err) != "ไม่รู้จักเขตเวลานี้ กรุณาเลือกเขตเวลาใหม่" {
		t.Errorf("bad timezone: %v", err)
	}
	if all := AllPlaces(); len(all) == 0 {
		t.Error("AllPlaces is empty")
	}
	if found, err := Places("เชียงใหม่"); err != nil || len(found) == 0 || len(found) > maxPlaces {
		t.Errorf("Places: %d, %v", len(found), err)
	}
	if _, err := PlacesOnline(context.Background(), "  "); thaiText(t, err) != "กรุณาพิมพ์ชื่อสถานที่" {
		t.Errorf("empty online search: %v", err)
	}
	opts := ExportOptions()
	if len(opts.Sections) != len(export.Sections) || len(opts.Columns) != len(export.Columns) {
		t.Errorf("ExportOptions: %+v", opts)
	}
	if check, err := CheckName("เกษม", somchai); err != nil {
		t.Errorf("CheckName: %v", err)
	} else if check.FirstConsonant != "ก" || len(check.Places) != 8 {
		t.Errorf("CheckName: %+v", check)
	}
	if trans, err := TransitAt(somchai, morning); err != nil || len(trans.Placements) != len(model.Planets) {
		t.Errorf("TransitAt: %+v, %v", trans, err)
	}
	if c, err := Compare(somchai, somying); err != nil || len(c.Aspects) == 0 {
		t.Errorf("Compare: %v", err)
	}
}
