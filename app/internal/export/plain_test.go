package export

import (
	"strings"
	"testing"
)

// TestPlainText looks for what Markdown says too: both are written from one document.
func TestPlainText(t *testing.T) {
	for name, r := range reports(t, Options{}) {
		data, err := Text(r)
		if err != nil {
			t.Fatalf("%s: %v", name, err)
		}
		text := string(data)
		d, err := r.document()
		if err != nil {
			t.Fatal(err)
		}
		for _, s := range d.Sections {
			if s.Title != "" && !strings.Contains(text, "\n== "+clean(s.Title)+"\n") {
				t.Errorf("%s has no section %s", name, s.Title)
			}
			for _, b := range s.Blocks {
				if b.Table == nil {
					continue
				}
				for _, row := range b.Table.plainRows() {
					for _, c := range row.Cells {
						if !strings.Contains(text, c) {
							t.Errorf("%s: %s has no %q", name, s.Title, c)
						}
					}
				}
			}
		}
		for _, line := range strings.Split(text, "\n") {
			if strings.TrimRight(line, " ") != line {
				t.Errorf("%s: spaces at the end of %q", name, line)
			}
		}
	}
	if _, err := Text(Natal{}); KindOf(err) != BadInput {
		t.Errorf("an empty chart: %v", err)
	}
}
