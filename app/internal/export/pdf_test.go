package export

import (
	"bytes"
	"context"
	"errors"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"testing"
	"time"

	"aetoxastro/internal/chart"
	"aetoxastro/internal/model"
)

// testPrinter uses the real browser with a temp folder that the test can check.
func testPrinter(t *testing.T) printer {
	t.Helper()
	found := findBrowsers()
	if len(found) == 0 {
		t.Skip("neither Microsoft Edge nor Google Chrome is installed, so no PDF can be made here")
	}
	root := filepath.Join(t.TempDir(), "ชื่อ ผู้ใช้ #1 100%") // a Windows user name can look like this
	if err := os.Mkdir(root, 0o755); err != nil {
		t.Fatal(err)
	}
	return printer{browsers: found, timeout: 60 * time.Second, work: workFolder(root)}
}

// nothingLeft waits for the cleanup in the background.
func nothingLeft(t *testing.T, p printer) {
	t.Helper()
	for range 300 {
		if left, _ := os.ReadDir(p.work.path()); len(left) == 0 {
			return
		}
		time.Sleep(100 * time.Millisecond)
	}
	onlyFiles(t, p.work.path())
}

var pagesNode = regexp.MustCompile(`/Type\s*/Pages\b[^>]*?/Count\s+(\d+)|/Count\s+(\d+)[^>]*?/Type\s*/Pages\b`)

func pages(t *testing.T, pdf []byte) int {
	t.Helper()
	most := 0
	for _, m := range pagesNode.FindAllSubmatch(pdf, -1) {
		n, _ := strconv.Atoi(string(m[1]) + string(m[2]))
		most = max(most, n)
	}
	if most == 0 {
		t.Error("the PDF has no page count")
	}
	return most
}

// manyEvents repeats the events of a year until there are more than 1,000.
func manyEvents() model.ScanResult {
	r := yearScan()
	var all []model.TransitEvent
	for year := 0; len(all) <= 1000; year++ {
		for _, e := range r.Events {
			e.Time = e.Time.AddDate(year, 0, 0)
			all = append(all, e)
		}
		r.Request.To = r.Request.From.AddDate(year+1, 0, 0)
	}
	r.Events = all
	return r
}

// stellium is a sky with every body in one sign.
func stellium(t *testing.T) model.Chart {
	t.Helper()
	var sky []model.Position
	for i, b := range model.Planets {
		sky = append(sky, model.Position{Body: b, Longitude: 121 + 2.7*float64(i), Speed: 1})
	}
	real := chartOf(t, somying)
	c, err := chart.Build(real.Birth, real.Moment, 120.5, sky)
	if err != nil {
		t.Fatal(err)
	}
	c.Taksa = real.Taksa
	return c
}

func TestPDF(t *testing.T) {
	p := testPrinter(t)
	all := reports(t, Options{})
	all["empty"] = reports(t, Options{Sections: []Section{}})["natal"]
	all["long name"] = hostileReports(t, hostileNames["long"])["natal"]
	all["script name"] = hostileReports(t, hostileNames["script"])["compatibility"]
	all["emoji name"] = hostileReports(t, hostileNames["emoji"])["transit"]
	all["many events"] = Scan{manyEvents(), Options{Generated: generated}}
	all["stellium"] = Natal{stellium(t), Options{Generated: generated}}
	least := map[string]int{"natal": 5, "compatibility": 3, "transit": 3, "scan": 4, "empty": 1, "many events": 40}

	var wait sync.WaitGroup
	limit := make(chan struct{}, 3) // also proves that exports can run side by side
	for name, r := range all {
		wait.Go(func() {
			limit <- struct{}{}
			defer func() { <-limit }()
			data, err := p.pdf(context.Background(), r)
			if err != nil {
				t.Errorf("%s: %v", name, err)
				return
			}
			if n := pages(t, data); n < least[name] || name == "empty" && n != 1 {
				t.Errorf("%s has %d pages", name, n)
			}
			for _, n := range notesAlone(t, data) {
				t.Errorf("%s: only a note says %q", name, n)
			}
			// To look at the pages: AETOX_EXPORT_CHECK=folder go test -run TestPDF
			if dir := os.Getenv("AETOX_EXPORT_CHECK"); dir != "" {
				if err := WriteFile(filepath.Join(dir, name+".pdf"), data); err != nil {
					t.Error(err)
				}
			}
		})
	}
	wait.Wait()
	nothingLeft(t, p)
}

func TestWritePDF(t *testing.T) {
	testPrinter(t)
	dir := filepath.Join(t.TempDir(), "งาน ของฉัน")
	if err := os.Mkdir(dir, 0o755); err != nil {
		t.Fatal(err)
	}
	r := reports(t, Options{Sections: []Section{SectionBasicInfo}})["natal"]
	path := filepath.Join(dir, FileName(r, FormatPDF))
	if err := os.WriteFile(path, []byte("เดิม"), 0o644); err != nil {
		t.Fatal(err)
	}

	// Canceled while the browser runs: the old file stays.
	ctx, cancel := context.WithTimeout(context.Background(), 300*time.Millisecond)
	defer cancel()
	began := time.Now()
	if err := WritePDF(ctx, path, r); KindOf(err) != TimedOut {
		t.Errorf("stopped by the caller: %v", err)
	}
	if took := time.Since(began); took > 10*time.Second {
		t.Errorf("stopping took %s", took)
	}
	ctx, cancel = context.WithCancel(context.Background())
	time.AfterFunc(300*time.Millisecond, cancel)
	if err := WritePDF(ctx, path, r); KindOf(err) != Canceled || !errors.Is(err, context.Canceled) {
		t.Errorf("canceled: %v", err)
	}
	if got, _ := os.ReadFile(path); string(got) != "เดิม" {
		t.Error("a canceled export changed the old file")
	}
	onlyFiles(t, dir, filepath.Base(path))

	if err := WritePDF(context.Background(), path, r); err != nil {
		t.Fatal(err)
	}
	got, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	if err := checkPDF(got, "ดวงกำเนิด สมหญิง ตัวอย่างดี"); err != nil {
		t.Error(err)
	}
	onlyFiles(t, dir, filepath.Base(path))

	if err := WritePDF(context.Background(), filepath.Join(dir, "ไม่มี", "a.pdf"), r); KindOf(err) != NoFolder {
		t.Errorf("missing folder: %v", err)
	}
}

func TestPrinterFailures(t *testing.T) {
	good := testPrinter(t)
	r := reports(t, Options{Sections: []Section{}})["natal"]
	notABrowser, err := os.Executable() // a program that ends at once and makes no PDF
	if err != nil {
		t.Fatal(err)
	}
	damaged := filepath.Join(t.TempDir(), "msedge.exe")
	if err := os.WriteFile(damaged, []byte("not a program"), 0o755); err != nil {
		t.Fatal(err)
	}

	none, broken, slow := good, good, good
	none.browsers = nil
	broken.browsers = []string{damaged, notABrowser}
	slow.timeout = 100 * time.Millisecond
	for name, c := range map[string]struct {
		printer
		kind Kind
	}{"no browser": {none, NoBrowser}, "broken browser": {broken, PrintFailed}, "too slow": {slow, TimedOut}} {
		if _, err := c.pdf(context.Background(), r); KindOf(err) != c.kind {
			t.Errorf("%s: %v, want %s", name, err, c.kind)
		}
	}
	long := yearScan()
	long.Events = make([]model.TransitEvent, MaxPDFEvents+1)
	for i := range long.Events {
		long.Events[i] = yearScan().Events[0]
	}
	if _, err := Preview(Scan{Result: long}, FormatPDF); KindOf(err) != TooLong {
		t.Errorf("preview of a scan that is too long: %v", err)
	}
	if _, err := good.pdf(context.Background(), Scan{Result: long}); KindOf(err) != TooLong {
		t.Errorf("a scan that is too long: %v", err)
	}
	// A browser that fails gives way to the next one.
	second := good
	second.browsers = append([]string{damaged}, good.browsers...)
	if _, err := second.pdf(context.Background(), r); err != nil {
		t.Errorf("fallback: %v", err)
	}
	nothingLeft(t, good)
}

// TestMain lets the test program stand in for a broken browser, and for another
// running copy of the app.
func TestMain(m *testing.M) {
	if work := os.Getenv("AETOX_TEST_SWEEP"); work != "" {
		Exporter{Work: work}.Sweep(0)
		os.Exit(0)
	}
	for _, a := range os.Args {
		if a == "--headless" {
			os.Exit(0)
		}
	}
	os.Exit(m.Run())
}

func TestCheckPDF(t *testing.T) {
	const title = "ดวง ก"
	good := []byte("%PDF-1.4\n1 0 obj\n<</Title <FEFF0E140E270E0700200E01>>>\nendobj\n2 0 obj\n<</Type /Pages\n/Count 1>>\nendobj\nxref\n0 3\ntrailer\n<<>>\nstartxref\n94\n%%EOF\n")
	at := bytes.Index(good, []byte("xref\n0"))
	good = bytes.Replace(good, []byte("\n94\n"), []byte("\n"+strconv.Itoa(at)+"\n"), 1)
	if err := checkPDF(good, title); err != nil {
		t.Errorf("a good file: %v", err)
	}
	for name, bad := range map[string][]byte{
		"empty":      nil,
		"HTML":       []byte("<html>"),
		"cut off":    good[:len(good)-10],
		"no pages":   bytes.Replace(good, []byte("/Pages"), []byte("/Pagez"), 1),
		"other page": bytes.Replace(good, []byte("0E01>"), []byte("0E02>"), 1),
		"bad index":  bytes.Replace(good, []byte("\n"+strconv.Itoa(at)+"\n%%"), []byte("\n9999\n%%"), 1),
	} {
		if checkPDF(bad, title) == nil {
			t.Errorf("%s passes as a PDF", name)
		}
	}
}

func TestFileURL(t *testing.T) {
	if got := fileURL(`C:\Users\ก ข\a#1%.html`); strings.ContainsAny(got, " #") || !strings.HasPrefix(got, "file:///C:/Users/") {
		t.Errorf("fileURL = %s", got)
	}
}
