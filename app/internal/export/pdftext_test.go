package export

import (
	"bytes"
	"context"
	"html"
	"regexp"
	"strings"
	"testing"
)

// pdfText reads the text of a PDF in the order it is drawn. With notes it uses
// the ActualText notes, as Xpdf and MuPDF do. Without, it takes the character of
// each glyph, as Edge, Chrome and pypdf do.
func pdfText(t *testing.T, data []byte, useNotes bool) string {
	t.Helper()
	f, err := parsePDF(data)
	if err != nil {
		t.Fatal(err)
	}
	fonts := map[int]*pdfFont{}
	var out strings.Builder
	for i := range f.objects {
		page, ok := f.read(i)
		if !ok || !bytes.Contains(page, []byte(" Tj")) {
			continue
		}
		notes, err := f.notes(page, fonts)
		if err != nil {
			t.Fatal(err)
		}
		inside := func(at int) (note, bool) {
			for _, n := range notes {
				if at > n.open[0] && at < n.stop[0] {
					return n, true
				}
			}
			return note{}, false
		}
		var font *pdfFont
		said := -1
		for _, m := range pageToken.FindAllSubmatchIndex(page, -1) {
			if m[4] >= 0 {
				font = fonts[hexlessInt(page[m[4]:m[5]])]
			}
			if m[6] < 0 || font == nil || font.chars == nil {
				continue
			}
			if n, ok := inside(m[6]); ok && useNotes {
				if said != n.open[0] {
					out.WriteString(n.text)
				}
				said = n.open[0]
				continue
			}
			for j := m[6]; j < m[7]; j += 4 {
				code := hexCode(page[j : j+4])
				c, known := font.chars[code]
				if !known || c == "" && code < aliasBase {
					t.Errorf("glyph %04X has no character", code)
				}
				out.WriteString(c)
			}
		}
	}
	return out.String()
}

// notesAlone lists the notes that say something their glyphs do not. Colour emoji
// are left out: their font has no character codes.
func notesAlone(t *testing.T, data []byte) []string {
	t.Helper()
	f, err := parsePDF(data)
	if err != nil {
		t.Error(err)
		return nil
	}
	var out []string
	for i := range f.objects {
		if page, ok := f.read(i); ok && bytes.Contains(page, []byte("/ActualText")) {
			notes, err := f.notes(page, map[int]*pdfFont{})
			if err != nil {
				t.Error(err)
			}
			for _, n := range notes {
				said := ""
				for _, g := range n.glyphs {
					said += g.font.char(g.code)
				}
				if said != n.text && !n.foreign {
					out = append(out, n.text)
				}
			}
		}
	}
	return out
}

func hexlessInt(b []byte) int {
	n := 0
	for _, c := range b {
		n = 10*n + int(c-'0')
	}
	return n
}

var anyTag = regexp.MustCompile(`(?s)<style>.*?</style>|<title>.*?</title>|<[^>]*>`)

// What a person copies from the PDF is what the report says, each text as many
// times as the page has it and never cut or doubled.
func TestPDFTextCanBeCopied(t *testing.T) {
	const stacked = "น้ำผึ้ง ผู้ใหญ่ญาญ่า กำปั่น ปิ่นฝึกตี๋"
	p := testPrinter(t)
	for name, c := range map[string]struct {
		report Report
		want   []string
	}{
		"natal": {reports(t, Options{})["natal"], []string{
			"วันเสาร์ที่ 25 กรกฎาคม พ.ศ. 2535 เวลา 08:20 น.", "08:20", "(UTC+07:00)", "18.7883, 98.9853",
			"สมหญิง ตัวอย่างดี", "ราศีสิงห์ 9°49′", "9°49′", "25 ก.ค. 2569 – 24 ก.ค. 2570", "17–35 ปี",
			"ตำแหน่งดาว", "ความเสื่อมเสีย", "ผู้ที่อยู่ในความดูแล", "เพชฌฆาต", "กุมภ์", "เริ่ม", "ฤ ฤๅ ฦ ฦๅ",
		}},
		"stacked marks": {Natal{chartOf(t, named(somying, stacked)), Options{Generated: generated, Sections: []Section{SectionBasicInfo}}},
			[]string{stacked, "น้ำ", "ผึ้ง", "ญาญ่า", "กำปั่น"}},
		"transit": {reports(t, Options{})["transit"], []string{"24 ธันวาคม พ.ศ. 2569 เวลา 09:30 น.", "ชื่อ", "ชื่อภพนับจากลัคนากำเนิด"}},
	} {
		data, err := p.pdf(context.Background(), c.report)
		if err != nil {
			t.Fatal(err)
		}
		if bytes.Contains(data, []byte("/Type3")) {
			t.Errorf("%s: a font was turned into drawings", name)
		}
		page, err := HTML(c.report)
		if err != nil {
			t.Fatal(err)
		}
		shown := html.UnescapeString(anyTag.ReplaceAllString(string(page), ""))
		for _, useNotes := range []bool{true, false} {
			got := pdfText(t, data, useNotes)
			for _, w := range c.want {
				if n, want := strings.Count(got, w), strings.Count(shown, w); n != want || want == 0 {
					t.Errorf("%s (notes %v): %q is in the PDF %d times, want %d", name, useNotes, w, n, want)
				}
			}
			if strings.ContainsAny(got, "\x00\uFFFD\u0E4D") {
				t.Errorf("%s (notes %v): the text has broken characters", name, useNotes)
			}
		}
	}
	nothingLeft(t, p)
}

func TestDrawnAs(t *testing.T) {
	for in, want := range map[string]string{
		"ที่": "ที่", "กำ": "ก\u0E4Dำ", "น้ำ": "น\u0E4D้ำ",
	} {
		if got := string(drawnAs(in)); got != want {
			t.Errorf("drawnAs(%q) = %+q", in, got)
		}
	}
}

// A file this does not know is refused, not damaged.
func TestRepairRefuses(t *testing.T) {
	for name, data := range map[string]string{
		"empty":     "",
		"no table":  "%PDF-1.5\nstartxref\n5\n%%EOF\n",
		"bad table": "%PDF-1.4\n1 0 obj\nxref\n0 9\nstartxref\n17\n%%EOF\n",
	} {
		if _, err := repairText([]byte(data)); err == nil {
			t.Errorf("%s was accepted", name)
		}
	}
}
