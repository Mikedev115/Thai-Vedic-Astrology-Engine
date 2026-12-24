// Package columns lines up Thai text in the columns of a terminal.
package columns

import (
	"strings"
	"unicode"
)

// Row is one line of a table, or a heading between the lines when Title is set.
type Row struct {
	Title string
	Cells []string
}

const (
	gap  = "  "
	rule = "─"
)

// Width is the number of terminal columns a text takes: vowels and tone marks
// above and below a letter take none, Chinese, Japanese and Korean signs two.
func Width(s string) int {
	n := 0
	for _, r := range s {
		switch {
		case unicode.In(r, unicode.Mn, unicode.Me, unicode.Cf):
		case unicode.In(r, unicode.Han, unicode.Hangul, unicode.Hiragana, unicode.Katakana):
			n += 2
		default:
			n++
		}
	}
	return n
}

// Line makes a text safe to show on one line of a terminal: a saved name could
// hold signs that move the cursor or change colours.
func Line(s string) string {
	return strings.Map(func(r rune) rune {
		switch {
		case unicode.IsControl(r):
			return ' '
		case unicode.Is(unicode.Bidi_Control, r):
			return -1
		}
		return r
	}, s)
}

// Table writes the rows below their head, every column as wide as its widest
// cell. No line ends in spaces.
func Table(b *strings.Builder, head []string, rows []Row) {
	lines := make([][]string, 0, len(rows)+1)
	lines = append(lines, head)
	for _, r := range rows {
		lines = append(lines, r.Cells)
	}
	var widths []int
	for i, cells := range lines {
		clean := make([]string, len(cells))
		for k, c := range cells {
			clean[k] = Line(c)
			if k == len(widths) {
				widths = append(widths, 0)
			}
			widths[k] = max(widths[k], Width(clean[k]))
		}
		lines[i] = clean
	}
	write := func(cells []string) {
		var line strings.Builder
		for k, c := range cells {
			if k > 0 {
				line.WriteString(gap)
			}
			line.WriteString(c + strings.Repeat(" ", widths[k]-Width(c)))
		}
		b.WriteString(strings.TrimRight(line.String(), " ") + "\n")
	}
	if len(head) > 0 {
		write(lines[0])
		under := make([]string, len(head))
		for k := range under {
			under[k] = strings.Repeat(rule, widths[k])
		}
		write(under)
	}
	for i, r := range rows {
		if r.Title != "" {
			b.WriteString("[" + Line(r.Title) + "]\n")
			continue
		}
		write(lines[i+1])
	}
}
