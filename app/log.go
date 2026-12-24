package main

import (
	"context"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"slices"
	"strings"
	"sync"
	"syscall"
	"time"

	"modernc.org/sqlite"

	"aetoxastro/internal/export"
	"aetoxastro/internal/scan"
)

// logFile is a small text file for finding faults. It must never hold names or
// birth data, and error texts can: a wrong date is quoted in its error and an
// export path holds a name. So only the kinds of errors are written.
type logFile struct {
	path  string
	limit int64

	mu sync.Mutex
}

func newLog(dir string) *logFile {
	return &logFile{path: filepath.Join(dir, "app.log"), limit: 512 << 10}
}

// failure writes one error.
func (l *logFile) failure(where string, err error) {
	l.line(where + ": " + strings.Join(kinds(err), " > "))
}

// panicked writes a panic with the functions it came through. debug.Stack would
// also print their arguments.
func (l *logFile) panicked(where string, value any) {
	text := fmt.Sprintf("%s: panic: %T", where, value)
	if err, ok := value.(runtime.Error); ok {
		text += ": " + err.Error()
	} else if err, ok := value.(error); ok {
		text += ": " + strings.Join(kinds(err), " > ")
	}
	var pc [48]uintptr
	frames := runtime.CallersFrames(pc[:runtime.Callers(3, pc[:])])
	for {
		f, more := frames.Next()
		text += fmt.Sprintf("\n\t%s %s:%d", f.Function, filepath.Base(f.File), f.Line)
		if !more {
			break
		}
	}
	l.line(text)
}

// line never fails: without a log the app must still work.
func (l *logFile) line(text string) {
	l.mu.Lock()
	defer l.mu.Unlock()
	if info, err := os.Stat(l.path); err == nil && info.Size() > l.limit {
		os.Remove(l.path + ".old")
		os.Rename(l.path, l.path+".old")
	}
	os.MkdirAll(filepath.Dir(l.path), 0o700)
	f, err := os.OpenFile(l.path, os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0o600)
	if err != nil {
		return
	}
	defer f.Close()
	fmt.Fprintf(f, "%s %s\n", time.Now().UTC().Format(time.RFC3339), text)
}

// kinds describes an error and those inside it without any text that could come
// from the user: the known errors, codes of Windows and SQLite, and else types.
func kinds(err error) []string {
	if err == nil {
		return nil
	}
	for _, k := range known {
		if err == k.err {
			return []string{err.Error()}
		}
	}
	for _, e := range []error{fs.ErrNotExist, fs.ErrPermission, fs.ErrExist, context.DeadlineExceeded, io.ErrUnexpectedEOF, errSlowStart, errEndedEarly} {
		if err == e {
			return []string{err.Error()}
		}
	}
	var here string
	var inside []error
	switch e := err.(type) {
	case syscall.Errno:
		here = fmt.Sprintf("windows %d %s", uint32(e), e.Error())
	case *sqlite.Error:
		here = fmt.Sprintf("sqlite %d", e.Code())
	case *exec.ExitError:
		here = e.ProcessState.String()
	case *fs.PathError:
		here, inside = e.Op, []error{e.Err}
	case *os.LinkError:
		here, inside = e.Op, []error{e.Err}
	case *scan.PanicError: // its value can hold anything
		here = fmt.Sprintf("panic %T at %s", e.Value, e.Where)
		if r, ok := e.Value.(runtime.Error); ok {
			here += ": " + r.Error()
		}
	case *export.Error:
		here, inside = "export "+string(e.Kind), []error{e.Err}
	case interface{ Unwrap() []error }:
		inside = e.Unwrap()
	default:
		if in := errors.Unwrap(err); in != nil {
			inside = []error{in}
		} else {
			here = fmt.Sprintf("%T", err)
		}
	}
	var out []string
	if here != "" {
		out = append(out, here)
	}
	for _, in := range inside {
		out = append(out, kinds(in)...)
	}
	return slices.Compact(out)
}
