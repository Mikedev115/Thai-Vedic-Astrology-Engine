package columns

import (
	"strings"
	"testing"
)

func TestWidth(t *testing.T) {
	for s, want := range map[string]int{"": 0, "abc": 3, "กิ่ง": 2, "น้ำ": 2, "ที่อยู่": 3, "東京": 4, "a\u200bb": 2} {
		if got := Width(s); got != want {
			t.Errorf("%q is %d wide, want %d", s, got, want)
		}
	}
}

func TestTable(t *testing.T) {
	var b strings.Builder
	Table(&b, []string{"ชื่อ", "x"}, []Row{{Cells: []string{"ที่อยู่", "1"}}, {Title: "กลุ่ม"}, {Cells: []string{"ก\x1b[2J", ""}}})
	want := "ชื่อ     x\n─────  ─\nที่อยู่    1\n[กลุ่ม]\nก [2J\n"
	if got := b.String(); got != want {
		t.Errorf("got\n%s\nwant\n%s", got, want)
	}
}
