package store

import (
	"context"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"strings"
	"syscall"
	"time"
)

// ErrNotDamaged is the answer of Reset for a file that can be used.
var ErrNotDamaged = errors.New("the chart file is not damaged")

// Writable reports whether the charts can be changed: it starts a change and
// takes it back, which leaves the file as it was.
func (s *Store) Writable(ctx context.Context) error {
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return wrap("test", err)
	}
	defer tx.Rollback()
	_, err = tx.ExecContext(ctx, fmt.Sprintf("PRAGMA user_version = %d", len(migrations))) // what it is already
	return wrap("test", err)
}

// BackupPath is where Backup keeps the copy of a chart file.
func BackupPath(path string) string { return beside(path, "backup") }

func beside(path, word string) string {
	ext := filepath.Ext(path)
	return strings.TrimSuffix(path, ext) + "-" + word + ext
}

// Backup copies the charts to BackupPath, unless that was done today or there
// are no charts, so that an empty library never replaces a full copy. The old
// copy stays until the new one is complete and on the disk.
func (s *Store) Backup(ctx context.Context) error {
	target := BackupPath(s.path)
	if info, err := os.Stat(target); err == nil && sameDay(info.ModTime(), time.Now()) {
		return nil
	}
	var charts int
	if err := s.db.QueryRowContext(ctx, "SELECT count(*) FROM charts").Scan(&charts); err != nil {
		return wrap("backup", err)
	}
	if charts == 0 {
		return nil
	}
	tmp := target + ".tmp"
	if err := os.Remove(tmp); err != nil && !errors.Is(err, fs.ErrNotExist) {
		return fmt.Errorf("store: backup: %w", err)
	}
	defer os.Remove(tmp)
	if _, err := s.db.ExecContext(ctx, "VACUUM INTO ?", tmp); err != nil {
		return wrap("backup", err)
	}
	// SQLite does not wait until this file is on the disk.
	if err := syncFile(tmp); err != nil {
		return fmt.Errorf("store: backup: %w", err)
	}
	if err := retry(func() error { return os.Rename(tmp, target) }); err != nil {
		return fmt.Errorf("store: backup: %w", err)
	}
	return nil
}

func sameDay(a, b time.Time) bool {
	return a.Local().Format(time.DateOnly) == b.Local().Format(time.DateOnly)
}

func syncFile(path string) error {
	f, err := os.OpenFile(path, os.O_RDWR, 0)
	if err != nil {
		return err
	}
	return errors.Join(f.Sync(), f.Close())
}

// Reset puts a damaged chart file aside under a dated name in the same folder,
// which it returns, so that the next Open starts an empty one. It deletes and
// overwrites nothing. A backup copy gets a dated name too, or the new library
// would soon replace the only good copy of the old charts. Any file that is not
// damaged is refused: with ErrNotDamaged or with the error of Open.
//
// No Store may be open on the file.
func Reset(path string) (kept string, err error) {
	return reset(path, time.Now())
}

func reset(path string, now time.Time) (kept string, err error) {
	s, err := Open(path)
	if err == nil {
		s.Close()
		return "", ErrNotDamaged
	}
	if !errors.Is(err, ErrCorrupt) {
		return "", err
	}

	date := now.Format("2006-01-02-150405")
	kept = beside(path, "damaged-"+date)
	backup := beside(BackupPath(path), date)
	for n := 2; exists(kept) || exists(backup); n++ {
		kept = beside(path, fmt.Sprintf("damaged-%s-%d", date, n))
		backup = beside(BackupPath(path), fmt.Sprintf("%s-%d", date, n))
	}
	// The chart file goes last. A journal left beside a new file would be
	// played back into it.
	type move struct{ from, to string }
	var done []move
	for _, m := range []move{
		{BackupPath(path), backup},
		{path + "-journal", kept + "-journal"},
		{path + "-wal", kept + "-wal"},
		{path + "-shm", kept + "-shm"},
		{path, kept},
	} {
		if m.from != path && !exists(m.from) {
			continue
		}
		if err := retry(func() error { return moveNew(m.from, m.to) }); err != nil {
			for _, d := range done {
				moveNew(d.to, d.from)
			}
			return "", wrapFile("put aside", err)
		}
		done = append(done, m)
	}
	return kept, nil
}

func exists(path string) bool {
	_, err := os.Lstat(path)
	return err == nil
}

// retry waits for virus scanners and sync programs, which hold new files for a
// moment.
func retry(do func() error) error {
	for try := 0; ; try++ {
		err := do()
		if err == nil || try == 5 || errors.Is(err, fs.ErrExist) {
			return err
		}
		time.Sleep(60 * time.Millisecond)
	}
}

// wrapFile is wrap for an error of the file system.
func wrapFile(action string, err error) error {
	const sharingViolation, lockViolation = syscall.Errno(32), syscall.Errno(33) // of Windows
	switch {
	case errors.Is(err, sharingViolation), errors.Is(err, lockViolation):
		return fmt.Errorf("store: %s: %w: %w", action, ErrLocked, err)
	case errors.Is(err, fs.ErrPermission):
		return fmt.Errorf("store: %s: %w: %w", action, ErrReadOnly, err)
	}
	return fmt.Errorf("store: %s: %w", action, err)
}
