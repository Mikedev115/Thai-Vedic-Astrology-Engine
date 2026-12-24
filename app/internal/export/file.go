package export

import (
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"time"
	"unicode/utf16"
)

const maxNameUnits = 120 // UTF-16 units of a suggested name without extension

var reservedName = regexp.MustCompile(`(?i)^(con|prn|aux|nul|conin\$|conout\$|clock\$|(com|lpt)[0-9¹²³])\s*(\.|$)`)

const forbidden = `<>:"/\|?*`

// FileName suggests a file name for a report. Thai text and emoji are kept.
func FileName(r Report, f Format) string { return safeName(r.fileBase()) + "." + string(f) }

// safeName makes a base name that Windows accepts.
func safeName(s string) string {
	s = clean(strings.Map(func(r rune) rune {
		if strings.ContainsRune(forbidden, r) {
			return ' '
		}
		return r
	}, clean(s)))
	for len(utf16.Encode([]rune(s))) > maxNameUnits {
		s = s[:cutPoint(s, len(s)-1)]
	}
	s = strings.Trim(s, " .") // Windows drops them from the end; a leading dot hides the file elsewhere
	if s == "" {
		return "รายงาน"
	}
	if reservedName.MatchString(s) {
		s = "_" + s
	}
	return s
}

// checkTarget finds the reasons for which path cannot be written, before any
// slow work and without touching an existing file.
func checkTarget(path string) error {
	fail := func(k Kind, format string, a ...any) error {
		return &Error{Kind: k, Path: path, Err: fmt.Errorf(format, a...)}
	}
	if path == "" || strings.ContainsRune(path, 0) || os.IsPathSeparator(path[len(path)-1]) {
		return fail(BadPath, "there is no file name")
	}
	base := filepath.Base(path)
	if strings.ContainsAny(base, forbidden) || strings.TrimRight(base, " .") != base || reservedName.MatchString(base) {
		return fail(BadPath, "%q is not a usable file name", base)
	}
	dir, err := os.Stat(filepath.Dir(path))
	switch {
	case errors.Is(err, fs.ErrPermission):
		return &Error{Kind: NoPermission, Path: path, Err: err}
	case err != nil:
		return &Error{Kind: NoFolder, Path: path, Err: err}
	case !dir.IsDir():
		return fail(NoFolder, "%s is not a folder", filepath.Dir(path))
	}
	old, err := os.Lstat(path)
	if errors.Is(err, fs.ErrNotExist) {
		return nil
	}
	if err != nil {
		return diskError(path, err)
	}
	if old.IsDir() {
		return fail(BadPath, "a folder has this name")
	}
	if old.Mode().Perm()&0o200 == 0 {
		return fail(NoPermission, "the file is read-only")
	}
	if err := canReplace(path); err != nil {
		return diskError(path, err)
	}
	return nil
}

// WriteFile saves data so that path holds either the whole new file or whatever
// it held before. The data goes to a temporary file in the same folder, which
// takes the name of the target only when it is complete and on the disk.
func WriteFile(path string, data []byte) (err error) {
	if err := checkTarget(path); err != nil {
		return err
	}
	tmp, err := os.CreateTemp(filepath.Dir(path), ".aetox-*.tmp")
	if err != nil {
		return diskError(path, err)
	}
	defer func() {
		if err != nil {
			tmp.Close()
			os.Remove(tmp.Name())
		}
	}()
	if _, err := tmp.Write(data); err != nil {
		return diskError(path, err)
	}
	if err := tmp.Sync(); err != nil {
		return diskError(path, err)
	}
	if err := tmp.Close(); err != nil {
		return diskError(path, err)
	}
	// Virus scanners and sync programs open new files for a moment.
	for try := 0; ; try++ {
		err = os.Rename(tmp.Name(), path)
		if err == nil {
			return nil
		}
		if try == 5 {
			break
		}
		time.Sleep(60 * time.Millisecond)
	}
	if known := checkTarget(path); known != nil {
		return known
	}
	if heldOpen(path) {
		return &Error{Kind: FileInUse, Path: path, Err: err}
	}
	return diskError(path, err)
}

func diskError(path string, err error) error {
	kind := diskErrorKind(err)
	if kind == "" {
		switch {
		case errors.Is(err, fs.ErrPermission):
			kind = NoPermission
		case errors.Is(err, fs.ErrNotExist):
			kind = NoFolder
		default:
			kind = WriteFailed
		}
	}
	return &Error{Kind: kind, Path: path, Err: err}
}
