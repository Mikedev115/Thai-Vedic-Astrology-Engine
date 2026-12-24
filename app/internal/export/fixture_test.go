package export

import (
	"context"
	"os"
	"path/filepath"
	"sync"
	"testing"
	"time"

	"aetoxastro/internal/model"
	"aetoxastro/internal/reading"
	"aetoxastro/internal/scan"
)

// Everyone here is invented.
var (
	somying = model.BirthData{
		ID: 1, Name: "สมหญิง ตัวอย่างดี", Year: 1992, Month: 7, Day: 25, Hour: 8, Minute: 20,
		Lat: 18.7883, Lon: 98.9853, Place: "เมืองเชียงใหม่ เชียงใหม่", Timezone: "Asia/Bangkok",
	}
	somchai = model.BirthData{
		ID: 2, Name: "สมชาย กล้าทดสอบ", Year: 1988, Month: 3, Day: 10, Hour: 4, Minute: 45,
		Lat: 13.7563, Lon: 100.5018, Place: "กรุงเทพมหานคร", Timezone: "Asia/Bangkok",
	}
	moment = model.BirthData{
		Name: "ดาวจร", Year: 2026, Month: 12, Day: 24, Hour: 9, Minute: 30,
		Lat: 13.7563, Lon: 100.5018, Place: "กรุงเทพมหานคร", Timezone: "Asia/Bangkok",
	}
	generated = time.Date(2026, 12, 24, 2, 30, 0, 0, time.UTC)
)

func chartOf(t testing.TB, b model.BirthData) model.Chart {
	t.Helper()
	c, err := reading.Of(b)
	if err != nil {
		t.Fatal(err)
	}
	return c
}

var yearScan = sync.OnceValue(func() model.ScanResult {
	from := time.Date(2026, 12, 31, 17, 0, 0, 0, time.UTC) // 1 January 2027 in Bangkok
	r, err := scan.Run(context.Background(), model.ScanRequest{
		Natal: somying, From: from, To: from.AddDate(1, 0, 0),
		Bodies: []model.Body{model.Sun, model.Mars, model.Mercury, model.Jupiter, model.Venus, model.Saturn, model.Rahu, model.Ketu, model.Uranus},
	}, nil)
	if err != nil {
		panic(err)
	}
	return r
})

// reports makes one of each report.
func reports(t testing.TB, o Options) map[string]Report {
	t.Helper()
	if o.Generated.IsZero() {
		o.Generated = generated
	}
	a, b := chartOf(t, somchai), chartOf(t, somying)
	pair, err := NewCompatibility(a, b, o)
	if err != nil {
		t.Fatal(err)
	}
	transit, err := NewTransit(b, chartOf(t, moment), 3, o)
	if err != nil {
		t.Fatal(err)
	}
	return map[string]Report{
		"natal":         Natal{b, o},
		"compatibility": pair,
		"transit":       transit,
		"scan":          Scan{yearScan(), o},
	}
}

// TestSamples writes one file of every report and format into the folder named
// by AETOX_EXPORT_SAMPLES, for a person to look at.
func TestSamples(t *testing.T) {
	dir := os.Getenv("AETOX_EXPORT_SAMPLES")
	if dir == "" {
		t.Skip("AETOX_EXPORT_SAMPLES is not set")
	}
	for name, r := range reports(t, Options{}) {
		for _, f := range []Format{FormatPDF, FormatMarkdown, FormatJSON, FormatICS} {
			if f == FormatICS && name != "scan" {
				continue
			}
			if err := Write(context.Background(), filepath.Join(dir, FileName(r, f)), r, f); err != nil {
				t.Errorf("%s %s: %v", name, f, err)
			}
		}
		page, err := HTML(r)
		if err == nil {
			err = WriteFile(filepath.Join(dir, "preview "+name+".html"), page)
		}
		if err != nil {
			t.Error(err)
		}
	}
}
