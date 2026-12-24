package export

import (
	"context"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func makeJob(t *testing.T, root, name string, age time.Duration) string {
	t.Helper()
	dir := filepath.Join(root, name)
	if err := os.MkdirAll(filepath.Join(dir, "profile"), 0o700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(dir, pageFile), []byte("สมหญิง"), 0o600); err != nil {
		t.Fatal(err)
	}
	then := time.Now().Add(-age)
	if err := os.Chtimes(dir, then, then); err != nil {
		t.Fatal(err)
	}
	return dir
}

// A job left behind goes at once, whatever its age. One in use stays, also when
// it is old and when the sweeper is another process.
func TestSweep(t *testing.T) {
	work := filepath.Join(t.TempDir(), "งาน [1]")
	makeJob(t, work, jobPrefix+"left", 0)
	makeJob(t, work, "other", 2*time.Hour)
	running, remove, err := workFolder(work).newJob()
	if err != nil {
		t.Fatal(err)
	}
	then := time.Now().Add(-5 * time.Hour)
	os.Chtimes(running, then, then)
	left := makeJob(t, work, jobPrefix+"left2", 0)

	cmd := exec.Command(os.Args[0])
	cmd.Env = append(os.Environ(), "AETOX_TEST_SWEEP="+work)
	if out, err := cmd.CombinedOutput(); err != nil {
		t.Fatalf("%v: %s", err, out)
	}
	if _, err := os.Stat(left); !os.IsNotExist(err) {
		t.Errorf("the other process left the abandoned job: %v", err)
	}
	if _, err := os.Stat(running); err != nil {
		t.Errorf("the other process removed a running job: %v", err)
	}
	Exporter{Work: work}.Sweep(0)
	if _, err := os.Stat(running); err != nil {
		t.Errorf("a running job was removed: %v", err)
	}
	remove()
	onlyFiles(t, work, "other")
}

// Older versions worked in the temp folder and had no lock.
func TestSweepOldVersions(t *testing.T) {
	temp := t.TempDir()
	t.Setenv("TEMP", temp)
	t.Setenv("TMP", temp)
	t.Setenv("TMPDIR", temp)
	makeJob(t, temp, jobPrefix+"old", 2*time.Hour)
	makeJob(t, temp, jobPrefix+"new", 0)
	makeJob(t, temp, "other", 2*time.Hour)
	Exporter{Work: filepath.Join(temp, "work")}.Sweep(0)
	onlyFiles(t, temp, jobPrefix+"new", "other")
}

// The page with the birth data is only ever in the work folder, and nothing is
// left there when an export is cancelled.
func TestCancelLeavesNothing(t *testing.T) {
	testPrinter(t)
	work, temp := filepath.Join(t.TempDir(), "work"), t.TempDir()
	t.Setenv("TEMP", temp)
	t.Setenv("TMP", temp)
	ctx, cancel := context.WithCancel(context.Background())
	seen := make(chan bool, 1)
	go func() {
		defer cancel()
		for range 500 {
			if found, _ := filepath.Glob(filepath.Join(work, jobPrefix+"*", "profile", "*")); len(found) > 0 {
				seen <- true
				return
			}
			time.Sleep(10 * time.Millisecond)
		}
		seen <- false
	}()
	path := filepath.Join(t.TempDir(), "a.pdf")
	err := Exporter{Work: work}.Write(ctx, path, reports(t, Options{})["natal"], FormatPDF)
	if KindOf(err) != Canceled || !<-seen {
		t.Errorf("%v", err)
	}
	Exporter{Work: work}.Sweep(5 * time.Second)
	onlyFiles(t, work)
	left, _ := os.ReadDir(temp)
	for _, e := range left {
		if strings.HasPrefix(e.Name(), jobPrefix) {
			t.Errorf("%s is in the temp folder", e.Name())
		}
	}
}
