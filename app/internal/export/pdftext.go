package export

import (
	"bytes"
	"compress/zlib"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"unicode/utf16"
)

// Chromium draws Thai correctly but describes its text badly. A letter with its
// marks gets an /ActualText note, which many readers ignore (Edge and Chrome
// themselves among them) and others read twice. Without the note some characters
// are lost: a raised tone mark is another glyph, which has no character in the
// PDF, and ำ is drawn as ํ and า.
//
// repairText gives every glyph its own character instead and drops the notes. Two
// kinds of letters need more: ำ has one glyph more than it has characters, and
// Edge puts a space before a mark that is drawn on a raised line, as in เริ่ม.
// There the letter carries the text of its marks, the marks say nothing, and the
// note stays, because MuPDF (SumatraPDF) needs it to skip silent glyphs. Nothing
// that is drawn changes.
//
// This knows only the plain structure that Chromium writes and returns an error
// for anything else; the caller then keeps the PDF as it was, which is still good
// to read and print.

const (
	saraAm    = 0x0E33
	saraAa    = 0x0E32
	nikhahit  = 0x0E4D
	aliasBase = 0x0800 // codes from here on are free for aliases
)

type pdfObject struct {
	head   []byte // everything up to the stream data, or the whole object
	stream []byte // as stored; nil when there is none
	tail   []byte // from "endstream" on
}

type pdfFile struct {
	start   []byte // the lines before the first object
	objects []pdfObject
	trailer []byte // from "trailer" to before "startxref"
}

var (
	xrefHead     = regexp.MustCompile(`^xref\n0 (\d+)\n`)
	streamStart  = regexp.MustCompile(`>>\s*stream\r?\n`)
	streamLength = regexp.MustCompile(`/Length (\d+)`)
	sizeEntry    = regexp.MustCompile(`/Size \d+`)
)

func parsePDF(data []byte) (*pdfFile, error) {
	end := startXref.FindSubmatchIndex(data)
	if end == nil {
		return nil, errors.New("no startxref")
	}
	at, _ := strconv.Atoi(string(data[end[2]:end[3]]))
	if at <= 0 || at >= len(data) {
		return nil, errors.New("startxref points nowhere")
	}
	m := xrefHead.FindSubmatch(data[at:])
	if m == nil {
		return nil, errors.New("no plain xref table")
	}
	count, _ := strconv.Atoi(string(m[1]))
	table := data[at+len(m[0]):]
	if count < 2 || len(table) < 20*count {
		return nil, errors.New("the xref table is short")
	}
	offsets := make([]int, count)
	var order []int
	for i := 1; i < count; i++ {
		entry := table[20*i : 20*i+20]
		n, err := strconv.Atoi(string(entry[:10]))
		if err != nil || entry[17] != 'n' || n <= 0 || n >= at {
			return nil, fmt.Errorf("xref entry %d is not usable", i)
		}
		offsets[i] = n
		order = append(order, i)
	}
	slices.SortFunc(order, func(a, b int) int { return offsets[a] - offsets[b] })
	f := &pdfFile{
		start:   data[:offsets[order[0]]],
		objects: make([]pdfObject, count),
		trailer: data[at+len(m[0])+20*count : end[0]],
	}
	if !bytes.HasPrefix(f.trailer, []byte("trailer")) || !sizeEntry.Match(f.trailer) {
		return nil, errors.New("no plain trailer")
	}
	for k, i := range order {
		stop := at
		if k+1 < len(order) {
			stop = offsets[order[k+1]]
		}
		whole := data[offsets[i]:stop]
		if !bytes.HasPrefix(whole, fmt.Appendf(nil, "%d 0 obj", i)) {
			return nil, fmt.Errorf("object %d is not where the table says", i)
		}
		o := pdfObject{head: whole}
		if s := streamStart.FindIndex(whole); s != nil {
			l := streamLength.FindSubmatch(whole[:s[1]])
			if l == nil {
				return nil, fmt.Errorf("stream %d has no plain length", i)
			}
			n, _ := strconv.Atoi(string(l[1]))
			if n > len(whole)-s[1] || !bytes.HasPrefix(bytes.TrimLeft(whole[s[1]+n:], "\r\n"), []byte("endstream")) {
				return nil, fmt.Errorf("stream %d has a wrong length", i)
			}
			o = pdfObject{whole[:s[1]], whole[s[1] : s[1]+n], whole[s[1]+n:]}
		}
		f.objects[i] = o
	}
	return f, nil
}

// read gives the content of a stream. ok is false for streams that hold no text
// of interest, such as images with their own compression.
func (f *pdfFile) read(i int) (data []byte, ok bool) {
	o := f.objects[i]
	if o.stream == nil || !bytes.Contains(o.head, []byte("/Filter /FlateDecode")) {
		return nil, false
	}
	z, err := zlib.NewReader(bytes.NewReader(o.stream))
	if err != nil {
		return nil, false
	}
	data, err = io.ReadAll(z)
	return data, err == nil
}

func deflate(data []byte) []byte {
	var b bytes.Buffer
	z := zlib.NewWriter(&b)
	z.Write(data) // a buffer never fails
	z.Close()
	return b.Bytes()
}

func (f *pdfFile) write(i int, data []byte) {
	o := &f.objects[i]
	o.stream = deflate(data)
	o.head = streamLength.ReplaceAll(o.head, fmt.Appendf(nil, "/Length %d", len(o.stream)))
}

func (f *pdfFile) addStream(data []byte) int {
	i, z := len(f.objects), deflate(data)
	f.objects = append(f.objects, pdfObject{
		fmt.Appendf(nil, "%d 0 obj\n<</Filter /FlateDecode\n/Length %d>> stream\n", i, len(z)), z, []byte("\nendstream\nendobj\n"),
	})
	return i
}

func (f *pdfFile) bytes() []byte {
	var b bytes.Buffer
	b.Write(f.start)
	offsets := make([]int, len(f.objects))
	for i, o := range f.objects[1:] {
		offsets[i+1] = b.Len()
		b.Write(o.head)
		b.Write(o.stream)
		b.Write(o.tail)
	}
	at := b.Len()
	fmt.Fprintf(&b, "xref\n0 %d\n0000000000 65535 f \n", len(f.objects))
	for _, n := range offsets[1:] {
		fmt.Fprintf(&b, "%010d 00000 n \n", n)
	}
	b.Write(sizeEntry.ReplaceAll(f.trailer, fmt.Appendf(nil, "/Size %d", len(f.objects))))
	fmt.Fprintf(&b, "startxref\n%d\n%%%%EOF\n", at)
	return b.Bytes()
}

// pdfFont is one font of the file with the characters of its glyphs.
type pdfFont struct {
	descendant, toUnicode int
	cmap                  []byte
	chars                 map[int]string // code to character; "" when the PDF knows none
	learned               map[int]rune   // characters found through the notes
	unsure                map[int]bool   // glyphs that stood for different characters
	aliases               map[alias]int  // extra codes for glyphs with another text
}

type alias struct {
	glyph int
	text  string
}

var (
	type0Font  = regexp.MustCompile(`/Subtype /Type0\b`)
	descendant = regexp.MustCompile(`/DescendantFonts \[(\d+) 0 R\]`)
	unicodeRef = regexp.MustCompile(`/ToUnicode (\d+) 0 R`)
	cmapBlock  = regexp.MustCompile(`(?s)beginbf(char|range)\n(.*?)endbf`)
	cmapChar   = regexp.MustCompile(`<([0-9A-F]{4})> <([0-9A-F]*)>`)
	cmapRange  = regexp.MustCompile(`<([0-9A-F]{4})> <([0-9A-F]{4})> <([0-9A-F]+)>`)
)

func (f *pdfFile) font(i int) (*pdfFont, error) {
	if i <= 0 || i >= len(f.objects) || !type0Font.Match(f.objects[i].head) {
		return nil, fmt.Errorf("font %d is not a Type 0 font", i)
	}
	d, u := descendant.FindSubmatch(f.objects[i].head), unicodeRef.FindSubmatch(f.objects[i].head)
	if d == nil || u == nil {
		return nil, fmt.Errorf("font %d is not complete", i)
	}
	x := &pdfFont{chars: map[int]string{}, learned: map[int]rune{}, unsure: map[int]bool{}, aliases: map[alias]int{}}
	x.descendant, _ = strconv.Atoi(string(d[1]))
	x.toUnicode, _ = strconv.Atoi(string(u[1]))
	if x.descendant >= len(f.objects) || x.toUnicode >= len(f.objects) {
		return nil, fmt.Errorf("font %d points nowhere", i)
	}
	cmap, ok := f.read(x.toUnicode)
	if !ok {
		return nil, fmt.Errorf("font %d has no readable character map", i)
	}
	x.cmap = cmap
	for _, b := range cmapBlock.FindAllSubmatch(cmap, -1) {
		if string(b[1]) == "char" {
			for _, m := range cmapChar.FindAllSubmatch(b[2], -1) {
				x.chars[hexCode(m[1])] = utf16Text(m[2])
			}
			continue
		}
		for _, m := range cmapRange.FindAllSubmatch(b[2], -1) {
			first := []rune(utf16Text(m[3]))
			for c := hexCode(m[1]); c <= hexCode(m[2]); c++ {
				if len(first) == 1 {
					x.chars[c] = string(first[0] + rune(c-hexCode(m[1])))
				}
			}
		}
	}
	return x, nil
}

func hexCode(b []byte) int {
	n, _ := strconv.ParseUint(string(b), 16, 32)
	return int(n)
}

// utf16Text decodes hexadecimal UTF-16. A lone zero means "no character".
func utf16Text(digits []byte) string {
	raw, err := hex.DecodeString(string(digits))
	if err != nil || len(raw)%2 != 0 {
		return ""
	}
	units := make([]uint16, len(raw)/2)
	for i := range units {
		units[i] = uint16(raw[2*i])<<8 | uint16(raw[2*i+1])
	}
	return strings.Trim(string(utf16.Decode(units)), "\x00")
}

// The parts of a page that matter here. Everything else is copied.
var pageToken = regexp.MustCompile(
	`/Span<</ActualText <FEFF([0-9A-F]*)> >> BDC\n|/F(\d+) [-.\d]+ Tf\b|<([0-9A-F]+)> Tj\b|\bBDC\b|\bBMC\b|\bEMC\b\n?|[-.\d]+ ([-.\d]+) Td\b`)

type glyph struct {
	font     *pdfFont
	code     int
	from, to int // place of its four digits in the page
}

type note struct {
	text       string
	raised     bool   // a mark stands higher than the letter
	foreign    bool   // holds glyphs of a font this cannot repair
	open, stop [2]int // the BDC and EMC of the note
	glyphs     []glyph
}

// notes finds every ActualText note of a page with the glyphs inside it.
func (f *pdfFile) notes(page []byte, fonts map[int]*pdfFont) ([]note, error) {
	if bytes.IndexByte(page, '(') >= 0 {
		return nil, errors.New("the page has text in another form")
	}
	var (
		done  []note
		stack []*note // nil for marked content of another kind
		font  *pdfFont
	)
	for _, m := range pageToken.FindAllSubmatchIndex(page, -1) {
		switch {
		case m[2] >= 0:
			stack = append(stack, &note{text: utf16Text(page[m[2]:m[3]]), open: [2]int{m[0], m[1]}})
		case m[4] >= 0:
			i, _ := strconv.Atoi(string(page[m[4]:m[5]]))
			font = fonts[i]
			if font == nil {
				x, err := f.font(i) // Chromium names a font after its object
				if err != nil {
					x = &pdfFont{} // a font without glyph codes, such as colour emoji
				}
				fonts[i], font = x, x
			}
		case m[6] >= 0:
			if len(stack) == 0 || stack[len(stack)-1] == nil {
				continue
			}
			if (m[7]-m[6])%4 != 0 || font == nil || font.chars == nil {
				stack[len(stack)-1].foreign = true
				continue
			}
			n := stack[len(stack)-1]
			for i := m[6]; i < m[7]; i += 4 {
				n.glyphs = append(n.glyphs, glyph{font, hexCode(page[i : i+4]), i, i + 4})
			}
		case m[8] >= 0:
			if n := len(stack); n > 0 && stack[n-1] != nil && len(stack[n-1].glyphs) > 0 {
				up, err := strconv.ParseFloat(string(page[m[8]:m[9]]), 64)
				stack[n-1].raised = stack[n-1].raised || err != nil || up != 0
			}
		case page[m[0]] == 'E':
			if len(stack) == 0 {
				return nil, errors.New("marked content is not balanced")
			}
			if n := stack[len(stack)-1]; n != nil {
				n.stop = [2]int{m[0], m[1]}
				done = append(done, *n)
			}
			stack = stack[:len(stack)-1]
		default:
			stack = append(stack, nil)
		}
	}
	if len(stack) != 0 {
		return nil, errors.New("marked content is not closed")
	}
	return done, nil
}

// drawnAs is the character each glyph of a Thai cluster stands for, in the order
// they are drawn. ำ is taken apart and its ํ goes below the tone mark; the two
// parts come back as nikhahit and saraAm.
func drawnAs(text string) []rune {
	var out []rune
	for _, r := range text {
		if r != saraAm {
			out = append(out, r)
			continue
		}
		at := len(out)
		for at > 0 && out[at-1] >= 0x0E48 && out[at-1] <= 0x0E4B {
			at--
		}
		out = append(slices.Insert(out, at, nikhahit), saraAm)
	}
	return out
}

// learn takes the characters of glyphs the PDF knows none for from the notes.
func learn(notes []note) {
	for _, n := range notes {
		chars := drawnAs(n.text)
		if n.foreign || len(chars) != len(n.glyphs) {
			continue
		}
		for i, g := range n.glyphs {
			r := chars[i]
			if r == saraAm || g.font.chars[g.code] != "" {
				continue
			}
			if old, ok := g.font.learned[g.code]; ok && old != r {
				g.font.unsure[g.code] = true
			}
			g.font.learned[g.code] = r
		}
	}
}

func (x *pdfFont) char(code int) string {
	if c := x.chars[code]; c != "" {
		return c
	}
	if r, ok := x.learned[code]; ok && !x.unsure[code] {
		return string(r)
	}
	return ""
}

type edit struct {
	from, to int
	text     string
}

// replace returns the edits that let the glyphs say what the note says, or nil
// when they cannot.
func (n note) replace() []edit {
	if n.foreign || n.text == "" {
		return nil
	}
	all := ""
	for _, g := range n.glyphs {
		all += g.font.char(g.code)
	}
	if all == n.text && !n.raised {
		return []edit{{n.open[0], n.open[1], ""}, {n.stop[0], n.stop[1], ""}}
	}
	chars := drawnAs(n.text)
	if len(chars) != len(n.glyphs) {
		return nil
	}
	for i, g := range n.glyphs {
		want := string(chars[i])
		if chars[i] == saraAm {
			want = string(rune(saraAa))
		}
		if g.font.char(g.code) != want {
			return nil
		}
	}
	// The letter carries its marks, and the า part of a final ำ carries the ำ.
	carried := strings.TrimSuffix(n.text, string(rune(saraAm)))
	var edits []edit
	for i, g := range n.glyphs {
		says := ""
		switch {
		case chars[i] == saraAm:
			says = string(rune(saraAm))
		case i == 0:
			says = carried
		}
		if says != g.font.char(g.code) {
			edits = append(edits, edit{g.from, g.to, g.font.alias(g.code, says)})
		}
	}
	return edits
}

func (x *pdfFont) alias(code int, text string) string {
	a := alias{code, text}
	if _, ok := x.aliases[a]; !ok {
		x.aliases[a] = aliasBase + len(x.aliases)
	}
	return fmt.Sprintf("%04X", x.aliases[a])
}

func apply(page []byte, edits []edit) []byte {
	slices.SortFunc(edits, func(a, b edit) int { return a.from - b.from })
	var out []byte
	at := 0
	for _, e := range edits {
		out = append(append(out, page[at:e.from]...), e.text...)
		at = e.to
	}
	return append(out, page[at:]...)
}

func repairText(data []byte) ([]byte, error) {
	f, err := parsePDF(data)
	if err != nil {
		return nil, err
	}
	fonts := map[int]*pdfFont{}
	pages := map[int][]byte{}
	notes := map[int][]note{}
	for i := range f.objects {
		page, ok := f.read(i)
		if !ok || !bytes.Contains(page, []byte("/ActualText")) {
			continue
		}
		n, err := f.notes(page, fonts)
		if err != nil {
			return nil, err
		}
		pages[i], notes[i] = page, n
		learn(n)
	}
	for i, page := range pages {
		var edits []edit
		for _, n := range notes[i] {
			edits = append(edits, n.replace()...)
		}
		f.write(i, apply(page, edits))
	}
	for _, x := range fonts {
		if x.chars == nil {
			continue
		}
		if err := f.saveFont(x); err != nil {
			return nil, err
		}
	}
	return f.bytes(), nil
}

var identityMap = []byte("/CIDToGIDMap /Identity")

// saveFont writes the learned characters and the extra codes into a font.
func (f *pdfFile) saveFont(x *pdfFont) error {
	var added []string
	for code, r := range x.learned {
		if x.unsure[code] {
			continue
		}
		x.cmap = bytes.ReplaceAll(x.cmap, fmt.Appendf(nil, "<%04X> <0000>\n", code), fmt.Appendf(nil, "<%04X> <%04X>\n", code, r))
	}
	if len(x.aliases) > 0 {
		head := f.objects[x.descendant].head
		widths, err := parseWidths(head)
		if err != nil {
			return err
		}
		if !bytes.Contains(head, identityMap) {
			return errors.New("the font has its own glyph map")
		}
		for code := range x.chars {
			if code >= aliasBase {
				return errors.New("the font has too many glyphs")
			}
		}
		toGlyph := make([]byte, 2*(aliasBase+len(x.aliases)))
		for i := range aliasBase {
			toGlyph[2*i], toGlyph[2*i+1] = byte(i>>8), byte(i)
		}
		extra := make([]string, len(x.aliases))
		for a, code := range x.aliases {
			toGlyph[2*code], toGlyph[2*code+1] = byte(a.glyph>>8), byte(a.glyph)
			extra[code-aliasBase] = widths[a.glyph]
			if extra[code-aliasBase] == "" {
				extra[code-aliasBase] = "0" // the default width Chromium sets
			}
			chars := ""
			for _, u := range utf16.Encode([]rune(a.text)) {
				chars += fmt.Sprintf("%04X", u)
			}
			added = append(added, fmt.Sprintf("<%04X> <%s>\n", code, chars))
		}
		slices.Sort(added)
		glyphs := f.addStream(toGlyph)
		head = bytes.Replace(head, identityMap, fmt.Appendf(nil, "/CIDToGIDMap %d 0 R", glyphs), 1)
		head = bytes.Replace(head, []byte("/W ["), fmt.Appendf(nil, "/W [%d [%s] ", aliasBase, strings.Join(extra, " ")), 1)
		f.objects[x.descendant].head = head
		block := fmt.Sprintf("%d beginbfchar\n%sendbfchar\nendcmap", len(added), strings.Join(added, ""))
		x.cmap = bytes.Replace(x.cmap, []byte("endcmap"), []byte(block), 1)
	}
	f.write(x.toUnicode, x.cmap)
	return nil
}

var (
	widthArray = regexp.MustCompile(`(?s)/W \[(.*?\])\s*\]`)
	widthRun   = regexp.MustCompile(`(\d+)\s*\[([^\]]*)\]`)
	noDefault  = regexp.MustCompile(`/DW 0\b`)
)

// parseWidths reads the widths of a font, all of them listed one by one.
func parseWidths(font []byte) (map[int]string, error) {
	m := widthArray.FindSubmatch(font)
	if m == nil || !noDefault.Match(font) || len(bytes.TrimSpace(widthRun.ReplaceAll(m[1], nil))) != 0 {
		return nil, errors.New("the font has its widths in another form")
	}
	out := map[int]string{}
	for _, run := range widthRun.FindAllSubmatch(m[1], -1) {
		first, _ := strconv.Atoi(string(run[1]))
		for i, w := range bytes.Fields(run[2]) {
			out[first+i] = string(w)
		}
	}
	return out, nil
}
