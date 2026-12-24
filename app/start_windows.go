package main

import (
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"slices"
	"strconv"
	"strings"
	"sync/atomic"
	"time"

	"golang.org/x/sys/windows"
)

// The page is shown by WebView2, which keeps a folder of its own data. When that
// folder cannot be used, WebView2 may answer nothing at all: the app would hang
// without a window and, as the only allowed instance, block every later start.
// So a start that fails or takes too long is tried once more, in a new process
// with a new folder. When that fails too, the user gets a message.
const (
	startLimit = 20 * time.Second
	retryLimit = 40 * time.Second // a slow computer needs longer for a new folder
	retryEnv   = "AETOX_RETRY_OF" // process id of the start that failed
)

var (
	errSlowStart  = errors.New("the page was not loaded in time")
	errEndedEarly = errors.New("the new version has ended at once")
)

type startState = int32

const (
	starting startState = iota
	loaded
	failed
)

// starter watches one start.
type starter struct {
	log   *logFile
	dir   string // of the app
	retry bool
	limit time.Duration

	// replaced in tests
	again func() error // starts the app once more
	tell  func(text string)
	exit  func(code int)

	folder string // of WebView2
	state  atomic.Int32
}

func newStarter(dir string, log *logFile) *starter {
	s := &starter{log: log, dir: dir, limit: startLimit, again: startAgain, tell: showError, exit: os.Exit}
	if pid := os.Getenv(retryEnv); pid != "" {
		os.Unsetenv(retryEnv)
		s.retry, s.limit = true, retryLimit
		waitForEnd(pid, 10*time.Second) // it holds the lock of the single instance
	}
	number := lastWebView(dir)
	if s.retry {
		number++
	}
	s.folder = webViewFolder(dir, number)
	return s
}

// begin is called when WebView2 starts; what comes before it, such as the
// installation of WebView2, may take any time.
func (s *starter) begin() {
	time.AfterFunc(s.limit, func() {
		if s.state.Load() == starting {
			s.fail(errSlowStart)
		}
	})
}

// done is called when the page has loaded.
func (s *starter) done() {
	if s.state.CompareAndSwap(starting, loaded) {
		go removeOldWebViews(s.dir, s.folder)
	}
}

// fail ends this process. It does not return, so that nothing goes on with a
// WebView2 that is not there.
func (s *starter) fail(err error) {
	if !s.state.CompareAndSwap(starting, failed) {
		if s.state.Load() == failed {
			select {} // the first failure is about to end the process
		}
		return
	}
	s.log.failure("start", err)
	if !s.retry {
		err := s.again()
		if err == nil {
			s.exit(1)
			return
		}
		s.log.failure("start again", err)
	} else {
		os.RemoveAll(s.folder) // or the next start would take it
	}
	s.tell("เปิด " + appTitle + " ไม่ได้ เพราะ Microsoft WebView2 ซึ่งใช้แสดงหน้าโปรแกรมไม่ทำงาน\n\n" +
		"กรุณาเปิดเครื่องใหม่แล้วลองอีกครั้ง ถ้ายังไม่ได้ ให้ซ่อมแซม Microsoft Edge WebView2 Runtime ในการตั้งค่า Windows หัวข้อแอป\n\n" +
		"ดวงที่บันทึกไว้ยังอยู่ครบ รายละเอียดอยู่ในไฟล์\n" + s.log.path)
	s.exit(1)
}

const webViewName = "WebView"

// webViewFolder is WebView for number 1, then WebView-2 and so on.
func webViewFolder(dir string, number int) string {
	name := webViewName
	if number > 1 {
		name += "-" + strconv.Itoa(number)
	}
	return filepath.Join(dir, name)
}

func webViewNumber(name string) (int, bool) {
	if name == webViewName {
		return 1, true
	}
	digits, ok := strings.CutPrefix(name, webViewName+"-")
	n, err := strconv.Atoi(digits)
	return n, ok && err == nil && n > 1 && strconv.Itoa(n) == digits
}

// lastWebView is the number of the newest folder, 1 when there is none.
func lastWebView(dir string) int {
	last := 1
	entries, _ := os.ReadDir(dir)
	for _, e := range entries {
		if n, ok := webViewNumber(e.Name()); ok {
			last = max(last, n)
		}
	}
	return last
}

// removeOldWebViews removes the folders that a newer one has replaced.
func removeOldWebViews(dir, used string) {
	entries, _ := os.ReadDir(dir)
	for _, e := range entries {
		if _, ok := webViewNumber(e.Name()); ok && !strings.EqualFold(e.Name(), filepath.Base(used)) {
			os.RemoveAll(filepath.Join(dir, e.Name()))
		}
	}
}

func startAgain() error {
	exe, err := os.Executable()
	if err != nil {
		return err
	}
	cmd := exec.Command(exe, os.Args[1:]...)
	cmd.Env = append(os.Environ(), retryEnv+"="+strconv.Itoa(os.Getpid()))
	return cmd.Start()
}

const (
	afterUpdate = "--after-update=" // process id of the version that was replaced
	updateLimit = 30 * time.Second  // for that version to close
	startWatch  = 1500 * time.Millisecond
)

// startUpdated starts the version that has replaced this one. It waits for this
// process to end, so if it ends first, it cannot run here.
func startUpdated(exe string) error {
	cmd := exec.Command(exe, afterUpdate+strconv.Itoa(os.Getpid()))
	if err := cmd.Start(); err != nil {
		return err
	}
	ended := make(chan error, 1)
	go func() { ended <- cmd.Wait() }()
	select {
	case err := <-ended:
		return errors.Join(errEndedEarly, err)
	case <-time.After(startWatch):
		return nil
	}
}

// waitAfterUpdate waits for the version that has started this one. It holds the
// lock of the single instance.
func waitAfterUpdate() {
	for i, arg := range os.Args {
		if pid, ok := strings.CutPrefix(arg, afterUpdate); ok {
			os.Args = slices.Delete(os.Args, i, i+1) // not for startAgain
			waitForEnd(pid, updateLimit)
			return
		}
	}
}

func waitForEnd(pid string, limit time.Duration) {
	n, err := strconv.ParseUint(pid, 10, 32)
	if err != nil {
		return
	}
	p, err := windows.OpenProcess(windows.SYNCHRONIZE, false, uint32(n))
	if err != nil {
		return // it has ended
	}
	defer windows.CloseHandle(p)
	windows.WaitForSingleObject(p, uint32(limit.Milliseconds()))
}

// showError shows a message box of Windows, which needs no window of the app.
func showError(text string) {
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	message, err := windows.UTF16PtrFromString(text)
	if err != nil {
		return
	}
	title, _ := windows.UTF16PtrFromString(appTitle)
	windows.MessageBox(0, message, title, windows.MB_OK|windows.MB_ICONERROR|windows.MB_SETFOREGROUND)
}
