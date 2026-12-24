package export

import (
	"crypto/rand"
	"os"
	"path/filepath"
	"strings"
	"time"
)

// workFolder is where the browser gets its page and its profile, in a folder of
// its own for each job. The page holds a name and birth data, so a job must not
// outlive its export: it is removed on every path, and a job that a killed
// program left behind is removed by the next one.
//
// A lock file beside the job, held as long as the job is used, tells the two
// apart. "" is the temp folder of the user.
type workFolder string

const (
	jobPrefix  = "aetox-pdf-"
	lockSuffix = ".lock"
	pageFile   = "report.html"
	resultFile = "report.pdf"
)

func (w workFolder) path() string {
	if w == "" {
		return os.TempDir()
	}
	return string(w)
}

// newJob makes the folder of one job. remove must be called when the browser has
// ended.
func (w workFolder) newJob() (dir string, remove func(), err error) {
	if err := os.MkdirAll(w.path(), 0o700); err != nil {
		return "", nil, err
	}
	w.sweep()
	for try := 0; ; try++ {
		// The lock comes first, so that no other program sees the job without it.
		dir = filepath.Join(w.path(), jobPrefix+rand.Text())
		release, err := lockFile(dir + lockSuffix)
		if err == nil {
			if err = os.Mkdir(dir, 0o700); err == nil {
				return dir, func() { w.remove(dir, release) }, nil
			}
			release()
		}
		if try == 10 {
			return "", nil, err
		}
	}
}

// remove deletes a job whose browser has just ended. A virus scanner can hold a
// file for some seconds more, so after a moment the rest is left to the
// background and to later sweeps. What is about the person goes first.
func (w workFolder) remove(dir string, release func()) {
	for _, name := range []string{pageFile, resultFile} {
		os.Remove(filepath.Join(dir, name))
	}
	gone := false
	for try := 0; try < 10 && !gone; try++ {
		if try > 0 {
			time.Sleep(50 * time.Millisecond)
		}
		gone = os.RemoveAll(dir) == nil
	}
	release()
	if gone {
		return
	}
	go func() {
		defer func() { recover() }() // the export is done; a sweep comes later
		for range 120 {
			time.Sleep(time.Second)
			if w.sweepJob(dir) {
				return
			}
		}
	}()
}

// sweep removes the jobs no program works on any more. It reports whether none
// is left.
func (w workFolder) sweep() bool {
	entries, _ := os.ReadDir(w.path())
	clean := true
	for _, e := range entries {
		// A lock goes with its job, or belongs to one that is just starting.
		if e.IsDir() && strings.HasPrefix(e.Name(), jobPrefix) && !w.sweepJob(filepath.Join(w.path(), e.Name())) {
			clean = false
		}
	}
	return clean
}

// sweepJob reports whether the job is gone.
func (w workFolder) sweepJob(dir string) bool {
	info, err := os.Lstat(dir)
	if err != nil {
		return os.IsNotExist(err)
	}
	// Older versions of the app worked in the temp folder without a lock. No
	// export takes an hour.
	if w == "" && time.Since(info.ModTime()) < time.Hour {
		return false
	}
	release, err := lockFile(dir + lockSuffix)
	if err != nil {
		return false
	}
	defer release()
	return os.RemoveAll(dir) == nil
}

// Sweep removes what exports of a program that was killed have left in the work
// folder, and what older versions left in the temp folder. Exports that run now,
// here or in another program, are not touched. It tries again for as long as
// wait while something of ours cannot be removed.
func (e Exporter) Sweep(wait time.Duration) {
	workFolder("").sweep()
	for end := time.Now().Add(wait); !workFolder(e.Work).sweep() && time.Now().Before(end); {
		time.Sleep(50 * time.Millisecond)
	}
}
