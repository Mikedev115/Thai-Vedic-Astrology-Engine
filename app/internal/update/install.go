package update

import (
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"strings"
	"time"
)

// oldEnd is added to the name of the running program when a new one takes its
// place. Windows lets a running program be renamed, but not deleted.
const oldEnd = ".old"

// CanReplace finds out whether the program can be replaced where it is.
func CanReplace(exe string) error {
	f, err := os.CreateTemp(filepath.Dir(exe), tempStart+"*"+tempEnd)
	if err != nil {
		return fmt.Errorf("%w: %w", ErrFolder, err)
	}
	f.Close()
	os.Remove(f.Name())
	if err := canRename(exe); err != nil {
		return fmt.Errorf("%w: %w", ErrFolder, err)
	}
	return nil
}

// Swap puts the file fresh in the place of the program exe, which stays beside it
// as exe.old. After an error the program is where it was, except after ErrBroken.
func Swap(exe, fresh string) error {
	old := exe + oldEnd
	if err := patiently(func() error { return remove(old) }); err != nil {
		return fmt.Errorf("%w: %w", ErrOldInUse, err)
	}
	if err := rename(exe, old); err != nil {
		return fmt.Errorf("%w: %w", ErrInstall, err)
	}
	if err := rename(fresh, exe); err != nil {
		if back := rename(old, exe); back != nil {
			return fmt.Errorf("%w: %w: %w", ErrBroken, back, err)
		}
		return fmt.Errorf("%w: %w", ErrInstall, err)
	}
	return nil
}

// Undo takes back a Swap.
func Undo(exe, fresh string) error {
	if err := rename(exe, fresh); err != nil {
		return fmt.Errorf("%w: %w", ErrBroken, err)
	}
	if err := rename(exe+oldEnd, exe); err != nil {
		if again := rename(fresh, exe); again != nil { // better the new one than none
			err = errors.Join(err, again)
		}
		return fmt.Errorf("%w: %w", ErrBroken, err)
	}
	return nil
}

// Sweep removes what an update has left beside the program: the version before
// and unfinished downloads.
func Sweep(exe string) error {
	dir := filepath.Dir(exe)
	entries, _ := os.ReadDir(dir)
	for _, e := range entries {
		if strings.HasPrefix(e.Name(), tempStart) && strings.HasSuffix(e.Name(), tempEnd) {
			os.Remove(filepath.Join(dir, e.Name()))
		}
	}
	// Windows can hold the file of a program for a moment after its end.
	return patiently(func() error { return remove(exe + oldEnd) })
}

func rename(from, to string) error {
	return patiently(func() error { return os.Rename(from, to) })
}

func remove(path string) error {
	if err := os.Remove(path); !errors.Is(err, fs.ErrNotExist) {
		return err
	}
	return nil
}

// patiently tries for a second, because virus scanners open new files for a moment.
func patiently(do func() error) error {
	for try := 0; ; try++ {
		err := do()
		if err == nil || try == 10 || errors.Is(err, fs.ErrNotExist) {
			return err
		}
		time.Sleep(100 * time.Millisecond)
	}
}
