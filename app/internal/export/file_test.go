package export

import (
	"bytes"
	"context"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"unicode/utf16"
	"unicode/utf8"
)

func TestSafeName(t *testing.T) {
	for in, want := range map[string]string{
		"ดวงกำเนิด น้ำผึ้ง":   "ดวงกำเนิด น้ำผึ้ง",
		`a/b\c:d*e?f"g<h>i|j`: "a b c d e f g h i j",
		"":                    "รายงาน",
		" . ":                 "รายงาน",
		"CON":                 "_CON",
		"nul.txt":             "_nul.txt",
		"com1":                "_com1",
		"COM¹":                "_COM¹",
		"console":             "console",
		"จบด้วยจุด...":        "จบด้วยจุด",
		"สอง\r\nบรรทัด\tแท็บ": "สอง บรรทัด แท็บ",
		"ดาว 🌟":         "ดาว 🌟",
		"\u202egpj.exe": "gpj.exe",
	} {
		if got := safeName(in); got != want {
			t.Errorf("safeName(%q) = %q, want %q", in, got, want)
		}
	}
	for kind, name := range hostileNames {
		for report, r := range hostileReports(t, name) {
			got := FileName(r, FormatPDF)
			if !strings.HasSuffix(got, ".pdf") || !utf8.ValidString(got) || strings.ContainsAny(got, forbidden+"\r\n\x00") ||
				len(utf16.Encode([]rune(got))) > maxNameUnits+4 {
				t.Errorf("%s %s: FileName = %q", kind, report, got)
			}
			// Windows itself must accept the name.
			path := filepath.Join(t.TempDir(), got)
			if err := WriteFile(path, []byte("x")); err != nil {
				t.Errorf("%s %s: %v", kind, report, err)
			}
		}
	}
	if got := FileName(reports(t, Options{})["natal"], FormatMarkdown); got != "ดวงกำเนิด สมหญิง ตัวอย่างดี.md" {
		t.Errorf("FileName = %q", got)
	}
}

// onlyFiles fails when anything but the named files is left in a folder.
func onlyFiles(t *testing.T, dir string, names ...string) {
	t.Helper()
	entries, err := os.ReadDir(dir)
	if err != nil {
		t.Fatal(err)
	}
	var got []string
	for _, e := range entries {
		got = append(got, e.Name())
	}
	if strings.Join(got, "|") != strings.Join(names, "|") {
		t.Errorf("the folder holds %q, want %q", got, names)
	}
}

func TestWriteFile(t *testing.T) {
	dir := filepath.Join(t.TempDir(), "โฟลเดอร์ ทดสอบ ๑")
	if err := os.Mkdir(dir, 0o755); err != nil {
		t.Fatal(err)
	}
	path := filepath.Join(dir, "น้ำ ผึ้ง.md")
	for _, data := range []string{"หนึ่ง", "สอง"} { // new, then replaced
		if err := WriteFile(path, []byte(data)); err != nil {
			t.Fatal(err)
		}
		if got, _ := os.ReadFile(path); string(got) != data {
			t.Errorf("read back %q", got)
		}
	}
	onlyFiles(t, dir, "น้ำ ผึ้ง.md")

	aFile := filepath.Join(dir, "น้ำ ผึ้ง.md")
	for name, c := range map[string]struct {
		path string
		kind Kind
	}{
		"missing folder":    {filepath.Join(dir, "ไม่มี", "a.pdf"), NoFolder},
		"missing drive":     {`Q:\ไม่มี\a.pdf`, NoFolder},
		"file as folder":    {filepath.Join(aFile, "a.pdf"), NoFolder},
		"empty path":        {"", BadPath},
		"folder as file":    {dir, BadPath},
		"ends in separator": {dir + `\`, BadPath},
		"stream name":       {filepath.Join(dir, "a:b.pdf"), BadPath},
		"wildcard":          {filepath.Join(dir, "a?.pdf"), BadPath},
		"device":            {filepath.Join(dir, "NUL"), BadPath},
		"final dot":         {dir + `\a.pdf.`, BadPath},
		"zero byte":         {dir + "\\a\x00.pdf", BadPath},
		"too long":          {filepath.Join(dir, strings.Repeat("ก", 300)+".pdf"), BadPath},
	} {
		err := WriteFile(c.path, []byte("x"))
		if KindOf(err) != c.kind {
			t.Errorf("%s: %v, want %s", name, err, c.kind)
			continue
		}
		if e := err.(*Error); e.Message() == "" {
			t.Errorf("%s has no message", name)
		}
	}
	onlyFiles(t, dir, "น้ำ ผึ้ง.md")
}

func TestReadOnlyTarget(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "a.json")
	if err := os.WriteFile(path, []byte("เดิม"), 0o444); err != nil {
		t.Fatal(err)
	}
	defer os.Chmod(path, 0o666)
	if err := WriteFile(path, []byte("ใหม่")); KindOf(err) != NoPermission {
		t.Errorf("got %v", err)
	}
	if got, _ := os.ReadFile(path); string(got) != "เดิม" {
		t.Errorf("the old file is now %q", got)
	}
	onlyFiles(t, dir, "a.json")
}

func TestMessages(t *testing.T) {
	for _, k := range []Kind{
		BadInput, NoEvents, TooLong, BadPath, NoFolder, NoPermission, FileInUse, DiskFull,
		WriteFailed, NoBrowser, PrintFailed, TimedOut, Canceled,
	} {
		if (&Error{Kind: k}).Message() == "" {
			t.Errorf("%s has no message", k)
		}
	}
}

// Every report in every format, saved, read back and equal to the bytes made in
// memory. PDFs have a test of their own.
func TestWriteAll(t *testing.T) {
	dir := t.TempDir()
	for name, r := range reports(t, Options{}) {
		for _, f := range []Format{FormatMarkdown, FormatJSON, FormatICS} {
			path := filepath.Join(dir, FileName(r, f))
			err := Write(context.Background(), path, r, f)
			if f == FormatICS && name != "scan" {
				if KindOf(err) != BadInput {
					t.Errorf("%s as ICS: %v", name, err)
				}
				continue
			}
			if err != nil {
				t.Errorf("%s %s: %v", name, f, err)
				continue
			}
			want, _ := Bytes(context.Background(), r, f)
			if got, _ := os.ReadFile(path); len(got) == 0 || !bytes.Equal(got, want) {
				t.Errorf("%s %s is not what was written", name, f)
			}
		}
	}
	if err := Write(context.Background(), filepath.Join(dir, "a.doc"), reports(t, Options{})["natal"], "doc"); KindOf(err) != BadInput {
		t.Errorf("unknown format: %v", err)
	}
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if err := Write(ctx, filepath.Join(dir, "b.md"), reports(t, Options{})["natal"], FormatMarkdown); KindOf(err) != Canceled {
		t.Errorf("canceled: %v", err)
	}
	if _, err := os.Stat(filepath.Join(dir, "b.md")); err == nil {
		t.Error("a canceled export left a file")
	}
}
