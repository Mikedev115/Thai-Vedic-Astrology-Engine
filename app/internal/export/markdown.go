package export

import (
	"bytes"
	"fmt"
	"strings"
)

var markdownEscapes = strings.NewReplacer(
	`&`, `&amp;`, `<`, `&lt;`, `>`, `&gt;`,
	`\`, `\\`, "`", "\\`", `*`, `\*`, `_`, `\_`, `~`, `\~`, `|`, `\|`,
	`[`, `\[`, `]`, `\]`, `#`, `\#`, `!`, `\!`, `$`, `\$`,
)

// md escapes text so that Markdown shows it as it is, also inside a table.
func md(s string) string { return markdownEscapes.Replace(clean(s)) }

func (c cell) markdown() string {
	parts := []string{c.Badge, c.Text, strings.Join(c.List, ", ")}
	if c.Note != "" {
		parts = append(parts, "("+c.Note+")")
	}
	return md(strings.Join(parts, " "))
}

type markdown struct{ bytes.Buffer }

func (m *markdown) line(format string, a ...any) { fmt.Fprintf(m, format+"\n", a...) }

func (m *markdown) row(cells []string) { m.line("| %s |", strings.Join(cells, " | ")) }

func (m *markdown) table(t *table) {
	for i, g := range t.Groups {
		if g.Title != "" {
			m.line("### %s\n", md(g.Title))
		}
		if g.Title != "" || i == 0 {
			head := make([]string, len(t.Head))
			for i, h := range t.Head {
				head[i] = md(h)
			}
			m.row(head)
			m.line("|%s", strings.Repeat(" --- |", len(t.Head)))
		}
		for _, r := range g.Rows {
			cells := make([]string, len(r.Cells))
			for i, c := range r.Cells {
				cells[i] = c.markdown()
				if r.Current {
					cells[i] = "**" + cells[i] + "**"
				}
			}
			m.row(cells)
		}
		if g.Title != "" || i == len(t.Groups)-1 {
			m.line("")
		}
	}
}

// Markdown writes a report in GitHub Flavored Markdown, UTF-8 with LF. The
// drawings become tables of the planets in each sign.
func Markdown(r Report) ([]byte, error) {
	d, err := r.document()
	if err != nil {
		return nil, err
	}
	var m markdown
	m.line("# %s %s\n", md(d.Kind), md(d.Title))
	if d.Lead != "" {
		m.line("%s\n", md(d.Lead))
	}
	if len(d.Sections) == 0 {
		m.line("ไม่ได้เลือกหัวข้อที่จะแสดงในรายงานนี้\n")
	}
	for _, s := range d.Sections {
		if s.Title != "" {
			m.line("## %s\n", md(s.Title))
		}
		if s.Note != "" {
			m.line("%s\n", md(s.Note))
		}
		for _, b := range s.Blocks {
			m.block(b)
		}
	}
	return append(bytes.TrimRight(m.Bytes(), "\n"), '\n'), nil
}

func (m *markdown) block(b block) {
	if b.Text != "" {
		m.line("%s\n", md(b.Text))
	}
	if len(b.Facts) > 0 {
		t := table{Head: []string{"ข้อมูล", "ค่า"}}
		for _, f := range b.Facts {
			t.add(text(f.Name), text(f.Value))
		}
		m.table(&t)
	}
	for _, c := range b.Taksa {
		if c.Centre {
			m.line("%s\n", md(c.Name))
		}
	}
	for _, t := range []*table{b.Table, b.Reading} {
		if t != nil {
			m.table(t)
		}
	}
	for _, c := range b.Cards {
		m.line("### %s %s\n", md(c.Badge), md(c.Title))
		m.table(&c.Table)
	}
	if b.Score != nil {
		m.line("**%s จาก %s คะแนน (%d%%)**\n", md(b.Score.Value), md(b.Score.Max), b.Score.Percent)
	}
}
