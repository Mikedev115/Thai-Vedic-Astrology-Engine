package main

import (
	"database/sql"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"aetoxastro/internal/store"
)

var garbage = []byte(strings.Repeat("not a database ", 100))

func status(t *testing.T, a *App) string {
	t.Helper()
	s, err := a.LibraryStatus()
	if err != nil {
		t.Fatal(err)
	}
	if s.Path != a.chartPath() || s.Kept != "" {
		t.Errorf("%+v", s)
	}
	return s.State
}

func TestDamagedLibrary(t *testing.T) {
	a, _ := testApp(t)
	if _, err := a.SavePerson(somchai); err != nil {
		t.Fatal(err)
	}
	if got := status(t, a); got != "ok" {
		t.Errorf("a good file is %s", got)
	}
	_, err := a.ResetLibrary()
	wantError(t, "reset of a good file", err, "ไม่ได้เสียหาย")
	if list, err := a.People(""); err != nil || len(list) != 1 {
		t.Fatalf("after a refused reset: %v, %v", list, err)
	}

	// The file is damaged under the running app.
	if err := os.WriteFile(a.chartPath(), garbage, 0o600); err != nil {
		t.Fatal(err)
	}
	if got := status(t, a); got != "damaged" {
		t.Fatalf("a damaged file is %s", got)
	}
	_, err = a.People("")
	wantError(t, "damaged", err, "เสียหาย")
	if !strings.Contains(logText(t, a), store.ErrCorrupt.Error()) {
		t.Errorf("log: %s", logText(t, a))
	}
	r, err := a.ResetLibrary()
	if err != nil || r.State != "ok" || r.Path != a.chartPath() || filepath.Dir(r.Kept) != a.dir ||
		!strings.Contains(r.Kept, time.Now().Format("2006-01-02")) {
		t.Fatalf("%+v, %v", r, err)
	}
	if kept, err := os.ReadFile(r.Kept); err != nil || string(kept) != string(garbage) {
		t.Errorf("the damaged file was not kept: %v", err)
	}
	if list, err := a.People(""); err != nil || len(list) != 0 {
		t.Errorf("new library: %v, %v", list, err)
	}
	if _, err := a.SavePerson(somying); err != nil {
		t.Error(err)
	}
	_, err = a.ResetLibrary()
	wantError(t, "second reset", err, "ไม่ได้เสียหาย")
}

func TestLibraryStates(t *testing.T) {
	a, _ := testApp(t)
	if _, err := a.SavePerson(somchai); err != nil {
		t.Fatal(err)
	}
	if err := os.Chmod(a.chartPath(), 0o400); err != nil {
		t.Fatal(err)
	}
	if got := status(t, a); got != "readonly" {
		t.Errorf("a read-only file is %s", got)
	}
	_, err := a.ResetLibrary()
	wantError(t, "reset of a read-only file", err, "เขียนไม่ได้")
	os.Chmod(a.chartPath(), 0o600)

	db, err := sql.Open("sqlite", a.chartPath())
	if err != nil {
		t.Fatal(err)
	}
	db.SetMaxOpenConns(1)
	run := func(query string) {
		t.Helper()
		if _, err := db.Exec(query); err != nil {
			t.Fatal(err)
		}
	}
	run("BEGIN EXCLUSIVE")
	if got := status(t, a); got != "locked" {
		t.Errorf("a locked file is %s", got)
	}
	_, err = a.ResetLibrary()
	wantError(t, "reset of a locked file", err, "โปรแกรมอื่นใช้อยู่")
	run("ROLLBACK")
	run("PRAGMA user_version = 99")
	if got := status(t, a); got != "newer" {
		t.Errorf("a file of a newer version is %s", got)
	}
	_, err = a.ResetLibrary()
	wantError(t, "reset of a newer file", err, "รุ่นใหม่กว่า")
	run("PRAGMA user_version = 1")
	run("PRAGMA application_id = 5")
	if got := status(t, a); got != "other" {
		t.Errorf("a file of another program is %s", got)
	}
	_, err = a.ResetLibrary()
	wantError(t, "reset of a foreign file", err, "โปรแกรมอื่น")
	run("PRAGMA application_id = 1096111192") // AETX
	db.Close()
	if list, err := a.People(""); err != nil || len(list) != 1 {
		t.Errorf("%v, %v", list, err)
	}
}

func TestZoneOffsets(t *testing.T) {
	a, _ := testApp(t)
	got, err := a.ZoneOffsets("Asia/Bangkok")
	want := []ZoneOffset{
		{time.Date(1599, 12, 31, 0, 0, 0, 0, time.UTC).Unix(), 24124},
		{time.Date(1920, 3, 31, 17, 17, 56, 0, time.UTC).Unix(), 25200},
	}
	if err != nil || len(got) != 2 || got[0] != want[0] || got[1] != want[1] {
		t.Errorf("%v, %v, want %v", got, err, want)
	}
	_, err = a.ZoneOffsets("Mars/Olympus")
	wantError(t, "unknown zone", err, "ไม่รู้จักเขตเวลานี้")
}

// writingApp has a PDF export that has reached the browser.
func writingApp(t *testing.T) (a *App, d *fakeDesktop, path string, result chan error) {
	t.Helper()
	a, d = testApp(t)
	path = filepath.Join(t.TempDir(), "ดวง.pdf")
	d.save = func(string, string, fileFilter) (string, error) { return path, nil }
	result = make(chan error, 1)
	go func() {
		_, err := a.Export(ExportRequest{Report: "natal", Format: "pdf", A: somchai})
		result <- err
	}()
	for range 1000 {
		if used, _ := filepath.Glob(filepath.Join(a.dir, "Export", "*", "profile", "*")); len(used) > 0 {
			return a, d, path, result
		}
		select {
		case err := <-result:
			if strings.Contains(err.Error(), "Microsoft Edge") {
				t.Skip(err)
			}
			t.Fatal("the export ended early: ", err)
		case <-time.After(5 * time.Millisecond):
		}
	}
	t.Fatal("the export does not start")
	return
}

func nothingLeft(t *testing.T, a *App) {
	t.Helper()
	left, err := os.ReadDir(filepath.Join(a.dir, "Export"))
	if err != nil || len(left) != 0 {
		t.Errorf("left behind: %v, %v", left, err)
	}
}

func TestCloseWaitsForExport(t *testing.T) {
	a, d, path, result := writingApp(t)
	d.answer = yes
	d.onAsk = func() {
		if a.mayClose() {
			t.Error("closed while the question is open")
		}
	}
	if a.mayClose() {
		t.Error("closed during an export")
	}
	if len(d.asked) != 1 || !strings.Contains(d.asked[0], "กำลังส่งออกไฟล์อยู่") {
		t.Errorf("asked %q", d.asked)
	}
	d.answer = noAnswer // the dialog did not work
	if a.mayClose() {
		t.Error("closed without an answer")
	}
	if err := <-result; err != nil {
		t.Fatal(err)
	}
	if info, err := os.Stat(path); err != nil || info.Size() < 10_000 {
		t.Errorf("%v, %v", info, err)
	}
	d.asked = nil
	if !a.mayClose() || len(d.asked) != 0 {
		t.Error("asked without an export")
	}
}

func TestCloseCancelsExport(t *testing.T) {
	a, d, path, result := writingApp(t)
	d.answer = no
	if !a.mayClose() {
		t.Error("does not close")
	}
	began := time.Now()
	a.shutdown()
	if took := time.Since(began); took > 7*time.Second {
		t.Errorf("closing took %s", took)
	}
	select { // shutdown has waited for it
	case err := <-result:
		wantError(t, "cancelled", err, "ยกเลิกการส่งออกแล้ว")
	case <-time.After(time.Second):
		t.Error("shutdown did not wait for the export")
	}
	nothingLeft(t, a)
	if _, err := os.Stat(path); !os.IsNotExist(err) {
		t.Errorf("a file was written: %v", err)
	}
	if text := logText(t, a); strings.Contains(text, "panic") {
		t.Error(text)
	}
}

// Closing the window by other means, with no question.
func TestShutdownDuringExport(t *testing.T) {
	a, _, _, result := writingApp(t)
	a.shutdown()
	nothingLeft(t, a)
	<-result
	_, err := a.Export(ExportRequest{Report: "natal", Format: "md", A: somchai})
	wantError(t, "an export after the end", err, "ยกเลิก")
}
