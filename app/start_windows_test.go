package main

import (
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"testing"
	"time"
)

type startLog struct {
	again, exits int
	told         []string
	againErr     error
	over         chan struct{}
}

func testStarter(t *testing.T, dir string, retry bool) (*starter, *startLog) {
	t.Helper()
	if retry {
		t.Setenv(retryEnv, "0")
	} else {
		t.Setenv(retryEnv, "")
	}
	r := &startLog{over: make(chan struct{}, 9)}
	s := newStarter(dir, newLog(dir))
	if s.retry != retry || os.Getenv(retryEnv) != "" {
		t.Fatalf("retry %v, %q", s.retry, os.Getenv(retryEnv))
	}
	s.again = func() error { r.again++; return r.againErr }
	s.tell = func(text string) { r.told = append(r.told, text) }
	s.exit = func(int) { r.exits++; r.over <- struct{}{} }
	return s, r
}

func TestSlowStart(t *testing.T) {
	dir := t.TempDir()
	os.Mkdir(filepath.Join(dir, "WebView"), 0o700)

	s, r := testStarter(t, dir, false)
	if s.folder != filepath.Join(dir, "WebView") {
		t.Errorf("folder %s", s.folder)
	}
	s.limit = time.Millisecond
	s.begin()
	<-r.over
	if r.again != 1 || r.exits != 1 || len(r.told) != 0 {
		t.Errorf("first start: %+v", r)
	}

	s, r = testStarter(t, dir, true)
	if s.folder != filepath.Join(dir, "WebView-2") {
		t.Errorf("folder of the retry %s", s.folder)
	}
	os.Mkdir(s.folder, 0o700)
	s.limit = time.Millisecond
	s.begin()
	<-r.over
	if r.again != 0 || r.exits != 1 || len(r.told) != 1 || !strings.Contains(r.told[0], "WebView2") || !strings.Contains(r.told[0], s.log.path) {
		t.Errorf("second start: %+v", r)
	}
	if _, err := os.Stat(s.folder); !os.IsNotExist(err) {
		t.Errorf("the useless folder is still there: %v", err)
	}
	data, _ := os.ReadFile(s.log.path)
	if strings.Count(string(data), "start: ") != 2 {
		t.Errorf("log: %s", data)
	}
}

func TestFailedStart(t *testing.T) {
	s, r := testStarter(t, t.TempDir(), false)
	r.againErr = errors.New("x")
	s.fail(errors.New("no environment"))
	if r.again != 1 || r.exits != 1 || len(r.told) != 1 {
		t.Errorf("%+v", r)
	}
}

func TestGoodStart(t *testing.T) {
	dir := t.TempDir()
	os.WriteFile(filepath.Join(dir, "WebView"), nil, 0o600) // not even a folder
	for _, name := range []string{"WebView-3", "WebView-old", "WebView-1", "Export"} {
		os.Mkdir(filepath.Join(dir, name), 0o700)
	}
	s, r := testStarter(t, dir, false)
	if s.folder != filepath.Join(dir, "WebView-3") {
		t.Fatalf("folder %s", s.folder)
	}
	s.limit = 20 * time.Millisecond
	s.begin()
	s.done()
	s.done()
	time.Sleep(200 * time.Millisecond)
	if r.again+r.exits+len(r.told) != 0 {
		t.Errorf("%+v", r)
	}
	var left []string
	entries, _ := os.ReadDir(dir)
	for _, e := range entries {
		left = append(left, e.Name())
	}
	if got := strings.Join(left, " "); got != "Export WebView-1 WebView-3 WebView-old" {
		t.Errorf("left: %s", got)
	}
}

func TestStartUpdated(t *testing.T) {
	exe, err := os.Executable()
	if err != nil {
		t.Fatal(err)
	}
	// This test program does not know the argument and ends at once.
	if err := startUpdated(exe); !errors.Is(err, errEndedEarly) {
		t.Errorf("a program that ends at once: %v", err)
	}
	if err := startUpdated(filepath.Join(t.TempDir(), "gone.exe")); err == nil {
		t.Error("started a program that is not there")
	}
}

func TestWaitAfterUpdate(t *testing.T) {
	old := exec.Command(filepath.Join(os.Getenv("SystemRoot"), "System32", "ping.exe"), "-n", "2", "127.0.0.1")
	if err := old.Start(); err != nil {
		t.Skip(err)
	}
	go old.Wait()
	defer func(args []string) { os.Args = args }(os.Args)
	os.Args = []string{"x.exe", afterUpdate + strconv.Itoa(old.Process.Pid), "y"}
	begin := time.Now()
	waitAfterUpdate()
	if took := time.Since(begin); took < 300*time.Millisecond || took > 10*time.Second {
		t.Errorf("waited %s", took)
	}
	if got := strings.Join(os.Args, " "); got != "x.exe y" {
		t.Errorf("arguments: %s", got)
	}
}
