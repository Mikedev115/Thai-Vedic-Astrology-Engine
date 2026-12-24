package export

import (
	"strings"

	"aetoxastro/internal/columns"
	"aetoxastro/internal/model"
)

// Text writes a report as plain text with aligned columns, for a terminal. Like
// Markdown it shows the planets in each sign instead of the drawings.
func Text(r Report) ([]byte, error) {
	d, err := r.document()
	if err != nil {
		return nil, err
	}
	var b strings.Builder
	b.WriteString(clean(d.Kind+" "+d.Title) + "\n")
	if d.Lead != "" {
		b.WriteString(clean(d.Lead) + "\n")
	}
	if len(d.Sections) == 0 {
		b.WriteString("\nไม่ได้เลือกหัวข้อที่จะแสดงในรายงานนี้\n")
	}
	for _, s := range d.Sections {
		if s.Title != "" {
			b.WriteString("\n== " + clean(s.Title) + "\n")
		}
		if s.Note != "" {
			b.WriteString(clean(s.Note) + "\n")
		}
		for _, x := range s.Blocks {
			x.plain(&b)
		}
	}
	return []byte(b.String()), nil
}

// EventText says in Thai what happened in the sky, such as อังคารเริ่มพักรในกรกฎ.
func EventText(e model.TransitEvent) string { return eventText(e, "") }

func (c cell) plain() string {
	parts := []string{c.Badge, c.Text, strings.Join(c.List, ", ")}
	if c.Note != "" {
		parts = append(parts, "("+c.Note+")")
	}
	return clean(strings.Join(parts, " "))
}

func (t *table) plainRows() []columns.Row {
	var rows []columns.Row
	for _, g := range t.Groups {
		if g.Title != "" {
			rows = append(rows, columns.Row{Title: clean(g.Title)})
		}
		for _, r := range g.Rows {
			cells := make([]string, len(r.Cells))
			for i, c := range r.Cells {
				cells[i] = c.plain()
			}
			rows = append(rows, columns.Row{Cells: cells})
		}
	}
	return rows
}

func (x block) plain(b *strings.Builder) {
	if x.Text != "" {
		b.WriteString("\n" + clean(x.Text) + "\n")
	}
	if len(x.Facts) > 0 {
		var rows []columns.Row
		for _, f := range x.Facts {
			rows = append(rows, columns.Row{Cells: []string{clean(f.Name), clean(f.Value)}})
		}
		b.WriteString("\n")
		columns.Table(b, nil, rows)
	}
	if len(x.Taksa) == len(taksaGrid) {
		var rows []columns.Row
		for i := 0; i < len(x.Taksa); i += 3 {
			var cells []string
			for _, c := range x.Taksa[i : i+3] {
				cells = append(cells, clean(c.Badge+" "+c.Name))
			}
			rows = append(rows, columns.Row{Cells: cells})
		}
		b.WriteString("\n")
		columns.Table(b, nil, rows)
	}
	for _, t := range []*table{x.Table, x.Reading} {
		if t != nil {
			b.WriteString("\n")
			columns.Table(b, t.Head, t.plainRows())
		}
	}
	if len(x.Cards) > 0 { // one table, so that all cards line up
		var rows []columns.Row
		for _, c := range x.Cards {
			rows = append(rows, columns.Row{Title: clean(c.Badge + " " + c.Title)})
			rows = append(rows, c.Table.plainRows()...)
		}
		b.WriteString("\n")
		columns.Table(b, x.Cards[0].Table.Head, rows)
	}
}
