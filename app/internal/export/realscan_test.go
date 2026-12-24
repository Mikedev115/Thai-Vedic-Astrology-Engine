package export

import (
	"bytes"
	"context"
	"encoding/json"
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"testing"
	"time"

	"aetoxastro/internal/chart"
	"aetoxastro/internal/model"
	"aetoxastro/internal/scan"
)

// The result of the real scanner goes to all four formats and comes back whole.
func TestRealScan(t *testing.T) {
	from := time.Date(2026, 12, 31, 17, 0, 0, 0, time.UTC) // 1 January 2027 in Bangkok
	result, err := scan.Run(context.Background(), model.ScanRequest{
		Natal: somying, From: from, To: from.AddDate(0, 3, 0), Bodies: model.Planets,
	}, nil)
	if err != nil {
		t.Fatal(err)
	}
	if len(result.Events) < 30 { // the Moon alone enters about 40 signs
		t.Fatalf("only %d events", len(result.Events))
	}
	r := Scan{result, Options{Generated: generated}}
	dir := t.TempDir()
	saved := func(f Format) []byte {
		path := filepath.Join(dir, FileName(r, f))
		if err := Write(context.Background(), path, r, f); err != nil {
			t.Fatalf("%s: %v", f, err)
		}
		data, err := os.ReadFile(path)
		if err != nil {
			t.Fatal(err)
		}
		return data
	}

	var file ScanFile
	if err := json.Unmarshal(saved(FormatJSON), &file); err != nil || !reflect.DeepEqual(file.Result, result) {
		t.Errorf("the scan changed on the way through JSON (%v)", err)
	}

	calendar := parseICS(t, saved(FormatICS))
	if len(calendar.events) != len(result.Events) {
		t.Fatalf("%d calendar events, want %d", len(calendar.events), len(result.Events))
	}

	text := saved(FormatMarkdown)
	checkMarkdown(t, text)
	rows := map[string]int{}
	for i, e := range result.Events {
		if got := calendar.events[i]; got["DTSTART"] != e.Time.UTC().Format(icsTime) || got["SUMMARY"] != eventText(e, "ราศี") {
			t.Errorf("calendar event %d is %v, want %v", i, got, e)
		}
		rows[eventText(e, "")]++
		at := chart.SignName(e.Transit.Sign) + " " + degrees(e.Transit.DegreeInSign) + " | " + chart.HouseName(e.Transit.House)
		if !bytes.Contains(text, []byte(at)) {
			t.Errorf("Markdown lacks %q", at)
		}
	}

	if len(findBrowsers()) == 0 {
		t.Skip("no browser for the PDF")
	}
	pdf := saved(FormatPDF)
	if err := checkPDF(pdf, "ปฏิทินดาวจร สมหญิง ตัวอย่างดี"); err != nil {
		t.Error(err)
	}
	printed := pdfText(t, pdf, false)
	for w, n := range rows {
		if got, md := strings.Count(printed, w), strings.Count(string(text), w); got != n || md != n {
			t.Errorf("%q is %d times in the PDF and %d times in Markdown, want %d", w, got, md, n)
		}
	}
}
