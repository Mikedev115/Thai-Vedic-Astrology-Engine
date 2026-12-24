package store

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"math"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"reflect"
	"runtime"
	"strings"
	"sync"
	"testing"
	"time"

	"aetoxastro/internal/engine"
	"aetoxastro/internal/model"
)

// Every person in these tests is invented.

var ctx = context.Background()

// TestMain points the user's folder at nothing, so that no test can reach the
// real databases.
func TestMain(m *testing.M) {
	for _, name := range []string{"APPDATA", "XDG_CONFIG_HOME", "HOME"} {
		os.Unsetenv(name)
	}
	os.Exit(m.Run())
}

func somchai() model.BirthData {
	return model.BirthData{
		Name: "สมชาย ใจดี", Year: 1985, Month: 3, Day: 14, Hour: 9, Minute: 26,
		Lat: 13.7563, Lon: 100.5018, Place: "กรุงเทพมหานคร", Timezone: "Asia/Bangkok",
	}
}

func named(name, place string) model.BirthData {
	b := somchai()
	b.Name, b.Place = name, place
	return b
}

func openTest(t *testing.T, path string) *Store {
	t.Helper()
	s, err := open(path, 5*time.Second)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { s.Close() })
	return s
}

func newStore(t *testing.T) *Store {
	t.Helper()
	return openTest(t, filepath.Join(t.TempDir(), "charts.db"))
}

func save(t *testing.T, s *Store, b model.BirthData) model.BirthData {
	t.Helper()
	saved, err := s.Save(ctx, b)
	if err != nil {
		t.Fatal(err)
	}
	return saved
}

func list(t *testing.T, s *Store, search string) []model.BirthData {
	t.Helper()
	l, err := s.List(ctx, search)
	if err != nil {
		t.Fatal(err)
	}
	return l
}

func namesOf(l []model.BirthData) string {
	var names []string
	for _, b := range l {
		names = append(names, b.Name)
	}
	return strings.Join(names, ",")
}

func wantErr(t *testing.T, err, want error) {
	t.Helper()
	if !errors.Is(err, want) {
		t.Errorf("error = %v, want %v", err, want)
	}
}

// rawDB opens a file with write access and no checks.
func rawDB(t *testing.T, path string) *sql.DB {
	t.Helper()
	db, err := openFile(path, time.Second, url.Values{})
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { db.Close() })
	return db
}

func exec1(t *testing.T, db *sql.DB, query string, args ...any) {
	t.Helper()
	if _, err := db.Exec(query, args...); err != nil {
		t.Fatal(err)
	}
}

func read(t *testing.T, path string) string {
	t.Helper()
	data, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	return string(data)
}

func TestSaveGetReopen(t *testing.T) {
	// A folder that does not exist, with characters that mean something in a URI.
	path := filepath.Join(t.TempDir(), "ดวง 100% #1 a+b", "sub", "charts.db")
	s := openTest(t, path)
	saved := save(t, s, somchai())
	want := somchai()
	want.ID = saved.ID
	if saved.ID == 0 || saved != want {
		t.Fatalf("saved %+v, want %+v", saved, want)
	}
	if err := s.Close(); err != nil {
		t.Fatal(err)
	}
	if entries, _ := os.ReadDir(filepath.Dir(path)); len(entries) != 1 {
		t.Errorf("files after closing: %v, want only charts.db", entries)
	}
	s = openTest(t, path)
	if got, err := s.Get(ctx, saved.ID); err != nil || got != want {
		t.Errorf("after reopening: %+v, %v", got, err)
	}
	if _, err := s.Get(ctx, 999); true {
		wantErr(t, err, ErrNotFound)
	}
}

func TestSaveUpdatesEveryField(t *testing.T) {
	s := newStore(t)
	id := save(t, s, somchai()).ID
	want := model.BirthData{
		ID: id, Name: "Jane Roe", Year: 1990, Month: 12, Day: 31, Hour: 23, Minute: 59,
		Lat: -33.8688, Lon: 151.2093, Place: "Sydney", Timezone: "Australia/Sydney",
	}
	// Every field must differ from the first version, or the test proves nothing.
	a, b := reflect.ValueOf(somchai()), reflect.ValueOf(want)
	for i := range a.NumField() {
		if a.Field(i).Equal(b.Field(i)) {
			t.Fatalf("field %s is not changed by this test", a.Type().Field(i).Name)
		}
	}
	if got := save(t, s, want); got != want {
		t.Errorf("returned %+v", got)
	}
	if got := list(t, s, ""); len(got) != 1 || got[0] != want {
		t.Errorf("stored %+v", got)
	}
	// Known bug of the old app: these alone were not saved.
	for _, change := range []func(*model.BirthData){
		func(b *model.BirthData) { b.Timezone = "Australia/Brisbane" },
		func(b *model.BirthData) { b.Place = "Bondi" },
		func(b *model.BirthData) { b.Minute = 0 },
		func(b *model.BirthData) { b.Lat = 0 },
	} {
		change(&want)
		save(t, s, want)
		if got, err := s.Get(ctx, id); err != nil || got != want {
			t.Errorf("got %+v, %v, want %+v", got, err, want)
		}
	}
	want.ID = 999
	_, err := s.Save(ctx, want)
	wantErr(t, err, ErrNotFound)
	want.ID = -1
	_, err = s.Save(ctx, want)
	wantErr(t, err, ErrNotFound)
}

func TestSaveRefusesInvalid(t *testing.T) {
	s := newStore(t)
	id := save(t, s, somchai()).ID
	for _, c := range []struct {
		change func(*model.BirthData)
		want   error
	}{
		{func(b *model.BirthData) { b.Name = "" }, ErrName},
		{func(b *model.BirthData) { b.Name = " \t\u00a0\u200b\n" }, ErrName},
		{func(b *model.BirthData) { b.Month, b.Day = 2, 30 }, engine.ErrDate},
		{func(b *model.BirthData) { b.Hour = 24 }, engine.ErrDate},
		{func(b *model.BirthData) { b.Year = 2528 }, engine.ErrRange},
		{func(b *model.BirthData) { b.Timezone = "" }, engine.ErrTimezone},
		{func(b *model.BirthData) { b.Timezone = "Asia/Nowhere" }, engine.ErrTimezone},
		{func(b *model.BirthData) { b.Lat = 91 }, engine.ErrPlace},
		{func(b *model.BirthData) { b.Lon = math.NaN() }, engine.ErrPlace},
	} {
		for _, saveID := range []int64{0, id} {
			b := somchai()
			b.ID = saveID
			c.change(&b)
			_, err := s.Save(ctx, b)
			wantErr(t, err, c.want)
		}
	}
	want := somchai()
	want.ID = id
	if got := list(t, s, ""); len(got) != 1 || got[0] != want {
		t.Errorf("a refused save changed the store: %+v", got)
	}
}

func TestDuplicates(t *testing.T) {
	s := newStore(t)
	first := save(t, s, somchai())
	for name, change := range map[string]func(*model.BirthData){
		"same":              func(*model.BirthData) {},
		"spaces":            func(b *model.BirthData) { b.Name = "  " + b.Name + "\u200b " },
		"other place label": func(b *model.BirthData) { b.Place = "Bangkok" },
		"float noise":       func(b *model.BirthData) { b.Lat += 1e-9 },
	} {
		b := somchai()
		change(&b)
		if got := save(t, s, b); got != first {
			t.Errorf("%s: got %+v, want the first chart", name, got)
		}
	}
	for name, change := range map[string]func(*model.BirthData){
		"name":     func(b *model.BirthData) { b.Name = "สมหญิง" },
		"year":     func(b *model.BirthData) { b.Year++ },
		"day":      func(b *model.BirthData) { b.Day++ },
		"minute":   func(b *model.BirthData) { b.Minute++ },
		"lat":      func(b *model.BirthData) { b.Lat += 0.001 },
		"lon":      func(b *model.BirthData) { b.Lon += 0.001 },
		"timezone": func(b *model.BirthData) { b.Timezone = "Asia/Tokyo" },
	} {
		b := somchai()
		change(&b)
		before := len(list(t, s, ""))
		if got := save(t, s, b); got.ID == first.ID || len(list(t, s, "")) != before+1 {
			t.Errorf("another %s must be another person", name)
		}
	}

	// An update may not turn one person into another one.
	other := save(t, s, named("วิภา", ""))
	copied := first
	copied.ID = other.ID
	_, err := s.Save(ctx, copied)
	wantErr(t, err, ErrDuplicate)
	if got, _ := s.Get(ctx, other.ID); got != other {
		t.Errorf("refused update changed the chart: %+v", got)
	}

	// A missing place name is filled in, and stays.
	if got := save(t, s, named("วิภา", "เชียงใหม่")); got.ID != other.ID || got.Place != "เชียงใหม่" {
		t.Errorf("place not filled in: %+v", got)
	}
	if got, _ := s.Get(ctx, other.ID); got.Place != "เชียงใหม่" {
		t.Errorf("place not stored: %+v", got)
	}

	// 0 and -0 are the same place.
	zero := named("ศูนย์", "")
	zero.Lat, zero.Lon = 0, 0
	id := save(t, s, zero).ID
	zero.Lat = math.Copysign(0, -1)
	if save(t, s, zero).ID != id {
		t.Error("-0 made a duplicate")
	}
}

func TestListAndSearch(t *testing.T) {
	s := newStore(t)
	if got := list(t, s, ""); got == nil || len(got) != 0 {
		t.Errorf("empty store: %#v, want an empty list", got)
	}
	for _, b := range []model.BirthData{
		named("กานดา", "เชียงใหม่"), named("100% แน่", "ลำพูน"), named("a_b", "Paris"),
		named("axb", `C:\x`), named("Ánna", "เชียงราย"),
	} {
		save(t, s, b)
	}
	for search, want := range map[string]string{
		"":                 "Ánna,axb,a_b,100% แน่,กานดา",
		"  ":               "Ánna,axb,a_b,100% แน่,กานดา",
		"กาน":              "กานดา",
		" กานดา\u200b":     "กานดา",
		"เชียง":            "Ánna,กานดา",
		"่":                "100% แน่,กานดา", // a lone tone mark
		"%":                "100% แน่",
		"_":                "a_b",
		"A":                "Ánna,axb,a_b", // in any case
		"paris":            "a_b",
		`\`:                "axb",
		"'; DROP TABLE x;": "",
	} {
		if got := namesOf(list(t, s, search)); got != want {
			t.Errorf("search %q: %s, want %s", search, got, want)
		}
	}
}

func TestDelete(t *testing.T) {
	s := newStore(t)
	keep, gone := save(t, s, named("ก", "")), save(t, s, named("ข", ""))
	if err := s.Delete(ctx, gone.ID); err != nil {
		t.Fatal(err)
	}
	wantErr(t, s.Delete(ctx, gone.ID), ErrNotFound)
	if got := list(t, s, ""); len(got) != 1 || got[0] != keep {
		t.Errorf("left: %+v", got)
	}
	// A window still showing the deleted chart must not overwrite a new one.
	if again := save(t, s, named("ค", "")); again.ID == gone.ID {
		t.Error("the id of a deleted chart was used again")
	}
	_, err := s.Save(ctx, gone)
	wantErr(t, err, ErrNotFound)
}

func TestConcurrentSaves(t *testing.T) {
	path := filepath.Join(t.TempDir(), "charts.db")
	// Two stores stand for two running copies of the app, opened together.
	stores := make([]*Store, 2)
	var wg sync.WaitGroup
	for i := range stores {
		wg.Go(func() {
			s, err := Open(path)
			if err != nil {
				t.Error(err)
				return
			}
			stores[i] = s
		})
	}
	wg.Wait()
	for _, s := range stores {
		if s == nil {
			t.FailNow()
		}
		defer s.Close()
	}
	for i := range 20 {
		wg.Go(func() {
			for _, name := range []string{"คนเดียวกัน", fmt.Sprintf("คนที่ %d", i)} {
				if _, err := stores[i%2].Save(ctx, named(name, "")); err != nil {
					t.Error(err)
				}
			}
			if _, err := stores[(i+1)%2].List(ctx, "คน"); err != nil {
				t.Error(err)
			}
		})
	}
	wg.Wait()
	if n := len(list(t, stores[0], "")); n != 21 {
		t.Errorf("%d charts, want 21", n)
	}
}

func TestCancelled(t *testing.T) {
	s := newStore(t)
	cancelled, cancel := context.WithCancel(ctx)
	cancel()
	_, err := s.Save(cancelled, somchai())
	wantErr(t, err, context.Canceled)
	save(t, s, somchai()) // the store still works
}

func TestMigrations(t *testing.T) {
	path := filepath.Join(t.TempDir(), "charts.db")
	if err := os.WriteFile(path, nil, 0o600); err != nil { // an empty file is a new store
		t.Fatal(err)
	}
	s := openTest(t, path)
	saved := save(t, s, somchai())
	check := func(want int) {
		t.Helper()
		if v, err := version(ctx, s.db, 99); err != nil || v != want {
			t.Errorf("version %d, %v, want %d", v, err, want)
		}
		if got, err := s.Get(ctx, saved.ID); err != nil || got != saved {
			t.Errorf("chart after migration: %+v, %v", got, err)
		}
	}
	check(1)

	// Opening a version 1 file again changes nothing.
	s.Close()
	before := read(t, path)
	s = openTest(t, path)
	check(1)
	s.Close()
	if read(t, path) != before {
		t.Error("opening an up-to-date file wrote to it")
	}

	// A failing step undoes the good one before it.
	s = openTest(t, path)
	good := "ALTER TABLE charts ADD COLUMN note TEXT NOT NULL DEFAULT ''"
	if err := migrate(ctx, s.db, []string{migrations[0], good, "ALTER TABLE nothing ADD COLUMN x"}); err == nil {
		t.Error("a broken migration succeeded")
	}
	check(1)
	for range 2 {
		if err := migrate(ctx, s.db, []string{migrations[0], good}); err != nil {
			t.Fatal(err)
		}
		check(2)
	}
	s.Close()

	// This program knows only version 1.
	_, err := Open(path)
	wantErr(t, err, ErrNewer)
}

func TestOpenLeavesOtherFilesAlone(t *testing.T) {
	dir := t.TempDir()
	valid := filepath.Join(dir, "valid.db")
	s := openTest(t, valid)
	for i := range 50 {
		save(t, s, named(fmt.Sprintf("คนที่ %d", i), strings.Repeat("ที่", 50)))
	}
	s.Close()
	content := read(t, valid)
	damaged := []byte(content)
	for i := 4096; i < 8192; i++ {
		damaged[i] = 0xff
	}
	old := filepath.Join(dir, "old.db")
	makeOld(t, old, oldPerson)

	for name, c := range map[string]struct {
		content string
		want    error
	}{
		"text":      {strings.Repeat("not a database. ", 500), ErrCorrupt},
		"short":     {"hello", ErrCorrupt},
		"damaged":   {string(damaged), ErrCorrupt},
		"truncated": {content[:len(content)/2], ErrCorrupt},
		"old app":   {read(t, old), ErrForeign},
	} {
		t.Run(name, func(t *testing.T) {
			path := filepath.Join(t.TempDir(), "charts.db")
			if err := os.WriteFile(path, []byte(c.content), 0o600); err != nil {
				t.Fatal(err)
			}
			s, err := Open(path)
			if err == nil {
				s.Close()
			}
			wantErr(t, err, c.want)
			if read(t, path) != c.content {
				t.Error("the file was changed")
			}
		})
	}
	if s, err := Open(dir); err == nil {
		s.Close()
		t.Error("opened a folder")
	}
	if _, err := Open(""); err == nil {
		t.Error("opened an empty name")
	}
	if _, err := Open(filepath.Join(valid, "charts.db")); err == nil {
		t.Error("opened a file inside a file")
	}
}

func TestLocked(t *testing.T) {
	path := filepath.Join(t.TempDir(), "charts.db")
	s, err := open(path, 50*time.Millisecond)
	if err != nil {
		t.Fatal(err)
	}
	defer s.Close()
	other := rawDB(t, path)
	exec1(t, other, "BEGIN EXCLUSIVE")
	_, err = open(path, 50*time.Millisecond)
	wantErr(t, err, ErrLocked)
	_, err = s.Save(ctx, somchai())
	wantErr(t, err, ErrLocked)
	_, err = s.List(ctx, "")
	wantErr(t, err, ErrLocked)
	exec1(t, other, "ROLLBACK")
	save(t, s, somchai())
}

func TestReadOnlyFile(t *testing.T) {
	path := filepath.Join(t.TempDir(), "charts.db")
	s := openTest(t, path)
	save(t, s, somchai())
	s.Close()
	if err := os.Chmod(path, 0o400); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { os.Chmod(path, 0o600) }) // or Windows cannot delete it
	s = openTest(t, path)
	if n := len(list(t, s, "")); n != 1 {
		t.Errorf("%d charts readable, want 1", n)
	}
	_, err := s.Save(ctx, named("ใหม่", ""))
	wantErr(t, err, ErrReadOnly)
}

func TestReadOnlyFolder(t *testing.T) {
	dir := t.TempDir()
	if runtime.GOOS == "windows" {
		// The read-only mark means nothing on a Windows folder; a deny rule for
		// everyone (S-1-1-0) on adding files and folders does.
		if out, err := exec.Command("icacls", dir, "/deny", "*S-1-1-0:(WD,AD)").CombinedOutput(); err != nil {
			t.Skipf("icacls: %v: %s", err, out)
		}
		t.Cleanup(func() { exec.Command("icacls", dir, "/remove:d", "*S-1-1-0").Run() })
	} else {
		os.Chmod(dir, 0o500)
		t.Cleanup(func() { os.Chmod(dir, 0o700) })
	}
	if os.WriteFile(filepath.Join(dir, "probe"), nil, 0o600) == nil {
		t.Skip("this user can write to a read-only folder")
	}
	for _, path := range []string{filepath.Join(dir, "charts.db"), filepath.Join(dir, "sub", "charts.db")} {
		s, err := Open(path)
		if err == nil {
			s.Close()
			t.Errorf("%s: opened", path)
			continue
		}
		t.Log(err)
	}
}

func TestDefaultPath(t *testing.T) {
	if path, err := DefaultPath(); err == nil {
		t.Errorf("no user folder: got %s", path)
	}
	dir := t.TempDir()
	t.Setenv("APPDATA", dir)
	t.Setenv("XDG_CONFIG_HOME", dir)
	path, err := DefaultPath()
	if want := filepath.Join(dir, "Aetox Astro", "charts.db"); err != nil || path != want {
		t.Errorf("got %s, %v, want %s", path, err, want)
	}
}
