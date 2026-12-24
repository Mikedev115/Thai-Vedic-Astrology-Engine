package export

import (
	"bytes"
	"context"
	"encoding/hex"
	"errors"
	"fmt"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"time"
	"unicode/utf16"
)

// printer makes a PDF with a Chromium browser that is already installed. Pure Go
// PDF libraries place Thai vowels and tone marks without the positioning tables
// of the font; the browser shapes them with HarfBuzz and breaks Thai lines with
// a dictionary.
type printer struct {
	browsers []string      // tried in order
	timeout  time.Duration // for each browser and each megabyte of the page
	work     workFolder
}

// MaxPDFEvents is the longest scan a PDF is made of, close to 300 pages. The
// browser runs out of memory on scans of a whole life with the Moon.
const MaxPDFEvents = 5000

// PDF prints a report to PDF in memory. It takes a few seconds and needs
// Microsoft Edge or Google Chrome.
func PDF(ctx context.Context, r Report) ([]byte, error) { return Exporter{}.pdf(ctx, r) }

func (e Exporter) pdf(ctx context.Context, r Report) ([]byte, error) {
	p := printer{browsers: findBrowsers(), timeout: 60 * time.Second, work: workFolder(e.Work)}
	return p.pdf(ctx, r)
}

func (p printer) pdf(ctx context.Context, r Report) ([]byte, error) {
	html, title, err := htmlPage(r)
	if err != nil {
		return nil, err
	}
	if err := checkLength(r); err != nil {
		return nil, err
	}
	if len(p.browsers) == 0 {
		return nil, &Error{Kind: NoBrowser, Err: errors.New("neither Microsoft Edge nor Google Chrome was found")}
	}
	var failures []error
	for _, browser := range p.browsers {
		if err := ctx.Err(); err != nil {
			return nil, stopped(err)
		}
		data, err := p.print(ctx, browser, html, title)
		if err == nil {
			return data, nil
		}
		if ctx.Err() != nil {
			return nil, stopped(ctx.Err())
		}
		failures = append(failures, fmt.Errorf("%s: %w", filepath.Base(browser), err))
	}
	err = errors.Join(failures...)
	if errors.Is(err, context.DeadlineExceeded) {
		return nil, &Error{Kind: TimedOut, Err: err}
	}
	return nil, &Error{Kind: PrintFailed, Err: err}
}

func checkLength(r Report) error {
	if s, ok := r.(Scan); ok && len(s.Result.Events) > MaxPDFEvents {
		return &Error{Kind: TooLong, Err: fmt.Errorf("%d events, the limit is %d", len(s.Result.Events), MaxPDFEvents)}
	}
	return nil
}

func (p printer) print(ctx context.Context, browser string, html []byte, title string) (data []byte, err error) {
	ctx, cancel := context.WithTimeout(ctx, p.timeout*time.Duration(1+len(html)>>20))
	defer cancel()

	dir, remove, err := p.work.newJob()
	if err != nil {
		return nil, err
	}
	defer remove()
	source, target := filepath.Join(dir, pageFile), filepath.Join(dir, resultFile)
	if err := os.WriteFile(source, html, 0o600); err != nil {
		return nil, err
	}

	cmd := exec.CommandContext(ctx, browser,
		"--headless",
		"--user-data-dir="+filepath.Join(dir, "profile"), // never the profile of the user
		"--no-first-run", "--no-default-browser-check", "--do-not-de-elevate",
		"--disable-gpu", "--disable-extensions", "--disable-sync", "--disable-breakpad",
		"--disable-background-networking", "--disable-component-update",
		"--disable-component-extensions-with-background-pages",
		"--host-resolver-rules=MAP * ~NOTFOUND", // no network at all
		"--no-pdf-header-footer", "--generate-pdf-document-outline",
		"--print-to-pdf="+target,
		fileURL(source),
	)
	// The messages go to a file. With a pipe, a child process that is slow to end
	// would hold up the export after the PDF is done.
	log, err := os.Create(filepath.Join(dir, "browser.log"))
	if err != nil {
		return nil, err
	}
	cmd.Stdout, cmd.Stderr = log, log
	cmd.Env = append(os.Environ(), "TEMP="+dir, "TMP="+dir) // its own leftovers too
	err = runGroup(cmd)
	log.Close()
	if ctx.Err() != nil {
		return nil, ctx.Err()
	}
	if err == nil {
		data, err = os.ReadFile(target)
	}
	if err == nil {
		err = checkPDF(data, title)
	}
	if err != nil {
		said, _ := os.ReadFile(log.Name())
		return nil, fmt.Errorf("%w: %s", err, bytes.TrimSpace(said[max(0, len(said)-2048):]))
	}
	// Without the repair the PDF looks the same but copies and searches worse.
	if better, err := repairText(data); err == nil && checkPDF(better, title) == nil {
		data = better
	}
	return data, nil
}

func fileURL(path string) string {
	return (&url.URL{Scheme: "file", Path: "/" + strings.TrimPrefix(filepath.ToSlash(path), "/")}).String()
}

var (
	startXref = regexp.MustCompile(`startxref\s+(\d+)\s+%%EOF\s*$`)
	pageCount = regexp.MustCompile(`/Type\s*/Pages\b`)
	pdfTitle  = regexp.MustCompile(`/Title\s*<([0-9A-Fa-f\s]+)>`)
)

// checkPDF makes sure that a PDF is whole and that it is the report, not an
// error page of the browser.
func checkPDF(data []byte, title string) error {
	if !bytes.HasPrefix(data, []byte("%PDF-")) {
		return errors.New("the result is not a PDF")
	}
	end := startXref.FindSubmatch(data[max(0, len(data)-1024):])
	if end == nil {
		return errors.New("the PDF is cut off")
	}
	at, err := strconv.Atoi(string(end[1]))
	if err != nil || at <= 0 || at >= len(data) {
		return errors.New("the PDF has no valid index")
	}
	if index := data[at:]; bytes.HasPrefix(index, []byte("xref")) && !pageCount.Match(data) {
		return errors.New("the PDF has no pages")
	}
	// The first title is that of the document. A browser that stores it in a way
	// this does not read is not an error.
	if m := pdfTitle.FindSubmatch(data); m != nil {
		if got, ok := decodeTitle(m[1]); ok && got != strings.Join(strings.Fields(title), " ") {
			return fmt.Errorf("the browser printed another page: %q", got)
		}
	}
	return nil
}

func decodeTitle(digits []byte) (string, bool) {
	raw, err := hex.DecodeString(strings.Join(strings.Fields(string(digits)), ""))
	if err != nil || len(raw) < 2 || len(raw)%2 != 0 || raw[0] != 0xFE || raw[1] != 0xFF {
		return "", false
	}
	units := make([]uint16, 0, len(raw)/2)
	for i := 2; i < len(raw); i += 2 {
		units = append(units, uint16(raw[i])<<8|uint16(raw[i+1]))
	}
	return strings.Join(strings.Fields(string(utf16.Decode(units))), " "), true
}
