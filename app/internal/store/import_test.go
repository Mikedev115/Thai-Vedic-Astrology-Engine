package store

import (
	"io/fs"
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"testing"
	"time"

	"aetoxastro/internal/engine"
)

const oldSchema = `CREATE TABLE saved_charts (
	id INTEGER NOT NULL, name VARCHAR, day INTEGER, month INTEGER, year INTEGER,
	hour INTEGER, minute INTEGER, lat FLOAT, lon FLOAT, timezone VARCHAR,
	ayanamsa_mode VARCHAR, custom_ayanamsa_offset FLOAT, created_at DATETIME,
	PRIMARY KEY (id))`

// Rows as SQL values: id, name, day, month, year, hour, minute, lat, lon,
// timezone, ayanamsa_mode, custom_ayanamsa_offset, created_at.
const oldPerson = `1, 'มานี ทดสอบ', 5, 6, 1978, 7, 45, 18.7883, 98.9853, 'Asia/Bangkok', 'HYBRID', 0.0, '2026-05-10 08:30:00.123456'`

func makeOld(t *testing.T, path string, rows ...string) {
	t.Helper()
	db := rawDB(t, path)
	exec1(t, db, oldSchema)
	for _, row := range rows {
		exec1(t, db, "INSERT INTO saved_charts VALUES ("+row+")")
	}
	if err := db.Close(); err != nil {
		t.Fatal(err)
	}
}

func importOld(t *testing.T, s *Store, path string) ImportResult {
	t.Helper()
	r, err := s.ImportOld(ctx, path)
	if err != nil {
		t.Fatal(err)
	}
	return r
}

func TestImport(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "astrology.db")
	makeOld(t, path,
		oldPerson,
		`2, 'ปี พ.ศ.', 29, 2, 2543, 0, 0, 13.75, 100.5, 'Asia/Bangkok', NULL, NULL, '2026-05-12 08:30:00.000000'`,
		`3, 'ไม่มีโซนเวลา', 1, 1, 1990, 12, 0, 13, 100, NULL, NULL, NULL, '2026-05-11 08:30:00.000000'`,
		`4, NULL, 1, 1, 1990, 12, 0, 13.75, 100.5, 'Asia/Bangkok', NULL, NULL, NULL`,
		`5, '   ', 1, 1, 1990, 12, 0, 13.75, 100.5, 'Asia/Bangkok', NULL, NULL, NULL`,
		`6, 'ไม่มีชั่วโมง', 1, 1, 1990, NULL, 0, 13.75, 100.5, 'Asia/Bangkok', NULL, NULL, NULL`,
		`7, 'ไม่มีพิกัด', 1, 1, 1990, 12, 0, NULL, 100.5, 'Asia/Bangkok', NULL, NULL, NULL`,
		`8, 'วันผิด', 31, 2, 1990, 12, 0, 13.75, 100.5, 'Asia/Bangkok', NULL, NULL, NULL`,
		`9, 'โซนผิด', 1, 1, 1990, 12, 0, 13.75, 100.5, 'Mars/Base', NULL, NULL, NULL`,
		`10, 'ปีผิด', 1, 1, 99999, 12, 0, 13.75, 100.5, 'Asia/Bangkok', NULL, NULL, NULL`,
		`11, 'ตัวหนังสือ', 'abc', 1, 1990, 12, 0, 13.75, 100.5, 'Asia/Bangkok', NULL, NULL, 'yesterday'`,
		`12, 'มานี ทดสอบ', 5, 6, 1978, 7, 45, 18.7883, 98.9853, 'Asia/Bangkok', 'LAHIRI', 1.5, NULL`,
		`13, 'มานี ทดสอบ', 5, 6, 1978, 19, 45, 18.7883, 98.9853, 'Asia/Bangkok', 'HYBRID', 0, '2020-01-01 00:00:00'`,
	)
	before, info := read(t, path), stat(t, path)
	s := newStore(t)
	today := save(t, s, somchai())

	r := importOld(t, s, path)
	if r.Imported != 4 || r.Present != 1 {
		t.Errorf("imported %d, present %d, want 4 and 1", r.Imported, r.Present)
	}
	wantSkipped := map[int64]error{
		4: ErrName, 5: ErrName, 6: ErrMissing, 7: ErrMissing, 8: engine.ErrDate,
		9: engine.ErrTimezone, 10: engine.ErrRange, 11: ErrMissing,
	}
	if len(r.Skipped) != len(wantSkipped) {
		t.Errorf("%d skipped, want %d: %+v", len(r.Skipped), len(wantSkipped), r.Skipped)
	}
	for _, note := range r.Skipped {
		wantErr(t, note.Err, wantSkipped[note.ID])
		if note.Reason == "" {
			t.Errorf("row %d has no reason", note.ID)
		}
	}
	if len(r.Adjusted) != 2 || r.Adjusted[0].ID != 2 || r.Adjusted[1].ID != 3 ||
		r.Adjusted[0].Err != (Repair{Kind: RepairYear, BE: 2543, CE: 2000}) ||
		r.Adjusted[1].Err != (Repair{Kind: RepairTimezone, Timezone: oldTimezone}) {
		t.Errorf("adjusted: %+v", r.Adjusted)
	}

	// Newest first by the date the old app saved them.
	all := list(t, s, "")
	if got, want := namesOf(all), today.Name+",ปี พ.ศ.,ไม่มีโซนเวลา,มานี ทดสอบ,มานี ทดสอบ"; got != want {
		t.Errorf("order %s, want %s", got, want)
	}
	if b := all[1]; b.Year != 2000 || b.Month != 2 || b.Day != 29 {
		t.Errorf("Buddhist year: %+v", b)
	}
	if b := all[2]; b.Timezone != "Asia/Bangkok" || b.Lat != 13 {
		t.Errorf("missing timezone: %+v", b)
	}
	if b := all[3]; b.Hour != 7 || b.Minute != 45 || b.Day != 5 || b.Month != 6 || b.Year != 1978 ||
		b.Lat != 18.7883 || b.Lon != 98.9853 || b.Place != "" {
		t.Errorf("person: %+v", b)
	}

	// Again, also after one of them was corrected.
	all[3].Minute = 50
	save(t, s, all[3])
	r2 := importOld(t, s, path)
	if r2.Imported != 0 || r2.Present != 5 || len(r2.Skipped) != len(wantSkipped) || len(r2.Adjusted) != 0 {
		t.Errorf("second import: %+v", r2)
	}
	if got := list(t, s, ""); !reflect.DeepEqual(got, all) {
		t.Errorf("second import changed the charts:\n%+v\n%+v", got, all)
	}

	// A deleted one comes back when asked for.
	if err := s.Delete(ctx, all[3].ID); err != nil {
		t.Fatal(err)
	}
	if r := importOld(t, s, path); r.Imported != 1 {
		t.Errorf("after deleting: %+v", r)
	}

	if read(t, path) != before {
		t.Error("the old file was changed")
	}
	if now := stat(t, path); !now.ModTime().Equal(info.ModTime()) {
		t.Error("the old file was touched")
	}
	if entries, _ := os.ReadDir(dir); len(entries) != 1 {
		t.Errorf("files left next to the old one: %v", entries)
	}
}

func stat(t *testing.T, path string) fs.FileInfo {
	t.Helper()
	info, err := os.Stat(path)
	if err != nil {
		t.Fatal(err)
	}
	return info
}

// A chart typed by hand before the import and corrected after it.
func TestImportKnowsHandTypedCharts(t *testing.T) {
	path := filepath.Join(t.TempDir(), "astrology.db")
	makeOld(t, path, oldPerson)
	s := newStore(t)
	b := named("มานี ทดสอบ", "เชียงใหม่")
	b.Year, b.Month, b.Day, b.Hour, b.Minute, b.Lat, b.Lon = 1978, 6, 5, 7, 45, 18.7883, 98.9853
	b = save(t, s, b)
	for range 2 {
		if r := importOld(t, s, path); r.Imported != 0 || r.Present != 1 {
			t.Errorf("%+v", r)
		}
		b.Hour++
		save(t, s, b)
	}
	if got := list(t, s, ""); len(got) != 1 || got[0] != b {
		t.Errorf("%+v", got)
	}
}

func TestImportUnusableFiles(t *testing.T) {
	dir := t.TempDir()
	file := func(name, content string) string {
		path := filepath.Join(dir, name)
		if err := os.WriteFile(path, []byte(content), 0o600); err != nil {
			t.Fatal(err)
		}
		return path
	}
	other := filepath.Join(dir, "other.db")
	db := rawDB(t, other)
	exec1(t, db, "CREATE TABLE something (x)")
	db.Close()

	s := newStore(t)
	for path, want := range map[string]error{
		filepath.Join(dir, "missing.db"): fs.ErrNotExist,
		file("empty.db", ""):             ErrNoTable,
		other:                            ErrNoTable,
		file("text.db", strings.Repeat("not a database ", 99)): ErrCorrupt,
	} {
		_, err := s.ImportOld(ctx, path)
		wantErr(t, err, want)
	}
	if _, err := os.Stat(filepath.Join(dir, "missing.db")); err == nil {
		t.Error("importing created the missing file")
	}
	if _, err := s.ImportOld(ctx, dir); err == nil {
		t.Error("imported a folder")
	}
	if n := len(list(t, s, "")); n != 0 {
		t.Errorf("%d charts from unusable files", n)
	}
}

// The oldest version of the app had no ayanamsa columns.
func TestImportOldestSchema(t *testing.T) {
	path := filepath.Join(t.TempDir(), "astrology.db")
	db := rawDB(t, path)
	exec1(t, db, "CREATE TABLE saved_charts (id INTEGER PRIMARY KEY, name VARCHAR, day INTEGER, month INTEGER, year INTEGER, hour INTEGER, minute INTEGER, lat FLOAT, lon FLOAT)")
	exec1(t, db, "INSERT INTO saved_charts VALUES (1, 'ปิติ', 1, 2, 1980, 3, 4, 13.7, 100.5)")
	db.Close()
	if r := importOld(t, newStore(t), path); r.Imported != 1 || len(r.Adjusted) != 1 {
		t.Errorf("%+v", r)
	}
}

// copyFiles copies a database that is still open, as a crash would leave it.
func copyFiles(t *testing.T, from, to string, suffixes ...string) {
	t.Helper()
	for _, suffix := range suffixes {
		if err := os.WriteFile(to+suffix, []byte(read(t, from+suffix)), 0o600); err != nil {
			t.Fatal(err)
		}
	}
}

func TestImportWALFile(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "astrology.db")
	makeOld(t, path, oldPerson)
	db := rawDB(t, path)
	exec1(t, db, "PRAGMA journal_mode = WAL")
	exec1(t, db, "UPDATE saved_charts SET hour = 8")

	crashed := filepath.Join(t.TempDir(), "astrology.db")
	copyFiles(t, path, crashed, "", "-wal")
	s := newStore(t)
	_, err := s.ImportOld(ctx, crashed)
	wantErr(t, err, ErrUnfinished)

	db.Close()
	before := read(t, path)
	if r := importOld(t, s, path); r.Imported != 1 {
		t.Errorf("%+v", r)
	}
	if got := list(t, s, ""); len(got) != 1 || got[0].Hour != 8 {
		t.Errorf("%+v", got)
	}
	if entries, _ := os.ReadDir(dir); len(entries) != 1 || read(t, path) != before {
		t.Errorf("the old folder changed: %v", entries)
	}
}

func TestImportAfterCrash(t *testing.T) {
	path := filepath.Join(t.TempDir(), "astrology.db")
	makeOld(t, path, oldPerson)
	db := rawDB(t, path)
	exec1(t, db, "PRAGMA cache_size = 1") // writes pages before the commit
	exec1(t, db, "BEGIN")
	exec1(t, db, `WITH RECURSIVE n(i) AS (SELECT 2 UNION ALL SELECT i + 1 FROM n WHERE i < 2000)
		INSERT INTO saved_charts (id, name) SELECT i, printf('%0100d', i) FROM n`)
	crashed := filepath.Join(t.TempDir(), "astrology.db")
	copyFiles(t, path, crashed, "", "-journal")
	exec1(t, db, "ROLLBACK")
	main, journal := read(t, crashed), read(t, crashed+"-journal")

	s := newStore(t)
	_, err := s.ImportOld(ctx, crashed)
	wantErr(t, err, ErrUnfinished)
	if read(t, crashed) != main || read(t, crashed+"-journal") != journal {
		t.Error("the old files were changed")
	}
	if n := len(list(t, s, "")); n != 0 {
		t.Errorf("%d charts imported", n)
	}
}

func TestImportWhileOldAppRuns(t *testing.T) {
	path := filepath.Join(t.TempDir(), "astrology.db")
	makeOld(t, path, oldPerson)
	db := rawDB(t, path)
	exec1(t, db, "BEGIN IMMEDIATE") // a save in progress
	s := newStore(t)
	if r := importOld(t, s, path); r.Imported != 1 {
		t.Errorf("%+v", r)
	}
	// While it writes, the import waits.
	exec1(t, db, "COMMIT")
	exec1(t, db, "BEGIN EXCLUSIVE")
	time.AfterFunc(100*time.Millisecond, func() { db.Exec("COMMIT") })
	if r := importOld(t, s, path); r.Present != 1 {
		t.Errorf("%+v", r)
	}
}

func TestOldPaths(t *testing.T) {
	appData, project := t.TempDir(), t.TempDir()
	t.Setenv("APPDATA", appData)
	t.Setenv("XDG_CONFIG_HOME", appData)
	if got := OldPaths(project); got == nil || len(got) != 0 {
		t.Errorf("nothing there: %#v", got)
	}
	installed := filepath.Join(appData, "AetoxAstro", "data", "astrology.db")
	source := filepath.Join(project, "backend", "data", "astrology.db")
	if err := os.MkdirAll(source, 0o700); err != nil { // a folder, not a file
		t.Fatal(err)
	}
	if err := os.MkdirAll(filepath.Dir(installed), 0o700); err != nil {
		t.Fatal(err)
	}
	makeOld(t, installed, oldPerson)
	if got := OldPaths(project); !reflect.DeepEqual(got, []string{installed}) {
		t.Errorf("%v", got)
	}
	if err := os.Remove(source); err != nil {
		t.Fatal(err)
	}
	makeOld(t, source, oldPerson)
	if got := OldPaths(project); !reflect.DeepEqual(got, []string{installed, source}) {
		t.Errorf("%v", got)
	}
	if got := OldPaths(""); !reflect.DeepEqual(got, []string{installed}) {
		t.Errorf("%v", got)
	}

	// The new app must not mistake the old folder for its own.
	path, err := DefaultPath()
	if err != nil || path == installed || filepath.Dir(path) == filepath.Dir(installed) {
		t.Errorf("DefaultPath %s, %v", path, err)
	}
}
