package store

import (
	"errors"
	"io/fs"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func names(t *testing.T, dir string) string {
	t.Helper()
	entries, err := os.ReadDir(dir)
	if err != nil {
		t.Fatal(err)
	}
	var out []string
	for _, e := range entries {
		out = append(out, e.Name())
	}
	return strings.Join(out, " ")
}

func write(t *testing.T, path, content string) {
	t.Helper()
	if err := os.WriteFile(path, []byte(content), 0o600); err != nil {
		t.Fatal(err)
	}
}

func TestReset(t *testing.T) {
	dir := filepath.Join(t.TempDir(), "ดวง 100% #1")
	path := filepath.Join(dir, "charts.db")
	s := openTest(t, path)
	save(t, s, somchai())
	if err := s.Backup(ctx); err != nil {
		t.Fatal(err)
	}
	s.Close()
	backup := read(t, BackupPath(path))

	_, err := Reset(path)
	wantErr(t, err, ErrNotDamaged)
	if got := names(t, dir); got != "charts-backup.db charts.db" {
		t.Fatalf("after a refused reset: %s", got)
	}

	// Twice in the same second. The journal is played back or put aside, but it
	// must not wait for the new file.
	now := time.Date(2026, 12, 24, 9, 30, 5, 0, time.Local)
	bad := strings.Repeat("not a database. ", 500)
	write(t, path, bad+"1")
	write(t, path+"-journal", "old journal")
	first, err := reset(path, now)
	if err != nil || first != filepath.Join(dir, "charts-damaged-2026-12-24-093005.db") {
		t.Fatalf("%s, %v", first, err)
	}
	if got := names(t, dir); got != "charts-backup-2026-12-24-093005.db charts-damaged-2026-12-24-093005.db" {
		t.Errorf("after the reset: %s", got)
	}
	write(t, path, bad+"2")
	second, err := reset(path, now)
	if err != nil || second != filepath.Join(dir, "charts-damaged-2026-12-24-093005-2.db") {
		t.Fatalf("%s, %v", second, err)
	}
	if read(t, first) != bad+"1" || read(t, second) != bad+"2" || read(t, filepath.Join(dir, "charts-backup-2026-12-24-093005.db")) != backup {
		t.Error("a kept file was changed")
	}
	s = openTest(t, path)
	if n := len(list(t, s, "")); n != 0 {
		t.Errorf("%d charts in the new library", n)
	}
	save(t, s, somchai())
}

func TestResetRefuses(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "charts.db")
	makeOld(t, path, oldPerson)
	_, err := Reset(path)
	wantErr(t, err, ErrForeign)
	os.Remove(path)

	// Another program holds the damaged file: nothing moves, the backup neither.
	bad := strings.Repeat("not a database. ", 500)
	write(t, path, bad)
	write(t, BackupPath(path), "backup")
	f, err := os.Open(path) // Go opens without the right to rename
	if err != nil {
		t.Fatal(err)
	}
	_, err = Reset(path)
	wantErr(t, err, ErrLocked)
	f.Close()
	if got := names(t, dir); got != "charts-backup.db charts.db" || read(t, path) != bad {
		t.Errorf("after a failed reset: %s", got)
	}
	if _, err := Reset(path); err != nil {
		t.Error(err)
	}
}

func TestMoveNewNeverReplaces(t *testing.T) {
	dir := t.TempDir()
	a, b := filepath.Join(dir, "a"), filepath.Join(dir, "b")
	write(t, a, "a")
	write(t, b, "b")
	if err := moveNew(a, b); !errors.Is(err, fs.ErrExist) {
		t.Errorf("%v", err)
	}
	if read(t, a) != "a" || read(t, b) != "b" {
		t.Error("a file was replaced")
	}
}

func TestBackup(t *testing.T) {
	path := filepath.Join(t.TempDir(), "ดวง 100% #1", "charts.db")
	copyPath := BackupPath(path)
	s := openTest(t, path)
	backup := func() {
		t.Helper()
		if err := s.Backup(ctx); err != nil {
			t.Fatal(err)
		}
	}
	age := func(d time.Duration) {
		t.Helper()
		then := time.Now().Add(-d)
		if err := os.Chtimes(copyPath, then, then); err != nil {
			t.Fatal(err)
		}
	}
	people := func() int {
		t.Helper()
		kept := openTest(t, copyPath) // a complete chart file with our mark and version
		defer kept.Close()
		return len(list(t, kept, ""))
	}

	backup()
	if exists(copyPath) {
		t.Error("an empty library was copied")
	}
	save(t, s, somchai())
	write(t, copyPath+".tmp", "left by a crash")
	backup()
	if n := people(); n != 1 {
		t.Errorf("%d charts in the copy", n)
	}
	save(t, s, named("คนที่สอง", ""))
	backup()
	if n := people(); n != 1 {
		t.Errorf("copied twice on one day: %d charts", n)
	}
	age(24 * time.Hour)
	backup()
	if n := people(); n != 2 {
		t.Errorf("%d charts in the copy of the next day", n)
	}

	// Everyone deleted, or a new library after a loss: the copy stays.
	age(48 * time.Hour)
	for _, b := range list(t, s, "") {
		if err := s.Delete(ctx, b.ID); err != nil {
			t.Fatal(err)
		}
	}
	backup()
	if n := people(); n != 2 {
		t.Errorf("an empty library replaced the copy: %d charts", n)
	}
	if got := names(t, filepath.Dir(path)); got != "charts-backup.db charts.db" {
		t.Errorf("files: %s", got)
	}
}

func TestWritable(t *testing.T) {
	path := filepath.Join(t.TempDir(), "charts.db")
	s := openTest(t, path)
	save(t, s, somchai())
	before := read(t, path)
	if err := s.Writable(ctx); err != nil {
		t.Error(err)
	}
	if read(t, path) != before {
		t.Error("the test changed the file")
	}
	s.Close()
	os.Chmod(path, 0o400)
	t.Cleanup(func() { os.Chmod(path, 0o600) })
	wantErr(t, openTest(t, path).Writable(ctx), ErrReadOnly)
}
