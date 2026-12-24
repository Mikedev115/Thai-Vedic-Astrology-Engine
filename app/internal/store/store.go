// Package store keeps the saved charts (คลังดวง) in one SQLite file. It stores
// what the user typed; positions are always calculated again.
package store

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"time"
	"unicode"

	"modernc.org/sqlite"
	sqlite3 "modernc.org/sqlite/lib"

	"aetoxastro/internal/engine"
	"aetoxastro/internal/model"
)

// Errors returned, wrapped with details, so that callers can translate them.
// Save also returns the errors of engine.Moment.
var (
	ErrNotFound  = errors.New("chart not found")
	ErrName      = errors.New("the name is empty")
	ErrDuplicate = errors.New("another saved chart already has the same name, birth time and place")
	ErrLocked    = errors.New("the chart file is in use by another program")
	ErrCorrupt   = errors.New("the chart file is damaged or is not a database")
	ErrReadOnly  = errors.New("the chart file cannot be written")
	ErrForeign   = errors.New("the file belongs to another program")
	ErrNewer     = errors.New("the chart file was made by a newer version of this program")
)

// busyTimeout is how long to wait for another process that holds the file.
const busyTimeout = 5 * time.Second

const timeLayout = "2006-01-02T15:04:05.000Z"

// Store is safe for concurrent use.
type Store struct {
	db   *sql.DB
	path string
}

// DefaultPath is where the app keeps its charts. The old app used the folder
// AetoxAstro, without the space.
func DefaultPath() (string, error) {
	dir, err := os.UserConfigDir()
	if err != nil {
		return "", fmt.Errorf("store: %w", err)
	}
	return filepath.Join(dir, "Aetox Astro", "charts.db"), nil
}

// Open opens the chart file, creating it and its folder when missing. A file
// that is damaged, locked or not ours gives an error and is left as it is.
func Open(path string) (*Store, error) {
	return open(path, busyTimeout)
}

func open(path string, wait time.Duration) (*Store, error) {
	if path == "" {
		return nil, errors.New("store: no file name")
	}
	if err := os.MkdirAll(filepath.Dir(path), 0o700); err != nil {
		return nil, fmt.Errorf("store: create folder: %w", err)
	}
	// The journal mode stays at SQLite's default, a rollback journal with full
	// sync: it survives a power cut, and the charts are always one single file
	// that can be copied as a backup, which WAL does not give.
	db, err := openFile(path, wait, url.Values{"_txlock": {"immediate"}})
	if err != nil {
		return nil, wrap("open", err)
	}
	ctx := context.Background()
	err = check(ctx, db)
	if err == nil {
		err = migrate(ctx, db, migrations)
	}
	if err != nil {
		db.Close()
		var e *sqlite.Error
		if errors.As(err, &e) && e.Code()&0xff == sqlite3.SQLITE_CANTOPEN {
			// SQLite does not say why, Windows does.
			if f, why := os.Open(path); why == nil {
				f.Close()
			} else {
				err = wrapFile("open", why)
			}
		}
		return nil, wrap("open "+path, err)
	}
	return &Store{db, path}, nil
}

// openFile prepares a connection; the file is first touched by the first query.
func openFile(path string, wait time.Duration, options url.Values) (*sql.DB, error) {
	path, err := filepath.Abs(path)
	if err != nil {
		return nil, err
	}
	path = filepath.ToSlash(path)
	if !strings.HasPrefix(path, "/") {
		path = "/" + path // C:/x becomes file:///C:/x
	}
	options.Set("_error_rc", "1")
	options.Set("_pragma", fmt.Sprintf("busy_timeout(%d)", wait.Milliseconds()))
	// Escaped, because a folder name may hold %, # or Thai letters.
	name := "file://" + (&url.URL{Path: path}).EscapedPath() + "?" + options.Encode()
	db, err := sql.Open("sqlite", name)
	if err != nil {
		return nil, err
	}
	// One connection is plenty for a desktop app, and makes goroutines queue
	// here instead of fighting over the file lock.
	db.SetMaxOpenConns(1)
	return db, nil
}

// check reads the whole file for damage. It is small, so this takes milliseconds.
func check(ctx context.Context, db *sql.DB) error {
	var result string
	if err := db.QueryRowContext(ctx, "PRAGMA integrity_check(1)").Scan(&result); err != nil {
		return err
	}
	if result != "ok" {
		return fmt.Errorf("%w: %s", ErrCorrupt, result)
	}
	return nil
}

// Close releases the file.
func (s *Store) Close() error {
	return s.db.Close()
}

// Save inserts a chart with ID 0, or replaces every field of the chart with
// that ID. It returns the chart as stored.
//
// Inserting a person who is already there returns the existing chart; its place
// name is filled in when it had none. Changing a chart into a copy of another
// one is refused with ErrDuplicate.
func (s *Store) Save(ctx context.Context, b model.BirthData) (model.BirthData, error) {
	b, err := clean(b)
	if err != nil {
		return model.BirthData{}, fmt.Errorf("store: save: %w", err)
	}
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return model.BirthData{}, wrap("save", err)
	}
	defer tx.Rollback()
	if b.ID != 0 {
		err = update(ctx, tx, b)
	} else {
		b, err = insertOnce(ctx, tx, b)
	}
	if err == nil {
		err = tx.Commit()
	}
	if err != nil {
		return model.BirthData{}, wrap("save", err)
	}
	return b, nil
}

func insertOnce(ctx context.Context, tx *sql.Tx, b model.BirthData) (model.BirthData, error) {
	found, err := scan(tx.QueryRowContext(ctx, "SELECT "+columns+" FROM charts WHERE identity = ?", identityOf(b)))
	if errors.Is(err, sql.ErrNoRows) {
		b.ID, err = insert(ctx, tx, b, "", time.Now())
		return b, err
	}
	if err == nil && found.Place == "" && b.Place != "" {
		found.Place = b.Place
		_, err = tx.ExecContext(ctx, "UPDATE charts SET place = ? WHERE id = ?", found.Place, found.ID)
	}
	return found, err
}

func insert(ctx context.Context, tx *sql.Tx, b model.BirthData, importedAs string, created time.Time) (int64, error) {
	result, err := tx.ExecContext(ctx, `INSERT INTO charts
		(name, year, month, day, hour, minute, lat, lon, place, timezone, identity, imported_as, created_at)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		b.Name, b.Year, b.Month, b.Day, b.Hour, b.Minute, b.Lat, b.Lon, b.Place, b.Timezone,
		identityOf(b), importedAs, created.UTC().Format(timeLayout))
	if err != nil {
		return 0, err
	}
	return result.LastInsertId()
}

func update(ctx context.Context, tx *sql.Tx, b model.BirthData) error {
	result, err := tx.ExecContext(ctx, `UPDATE charts SET
		name = ?, year = ?, month = ?, day = ?, hour = ?, minute = ?,
		lat = ?, lon = ?, place = ?, timezone = ?, identity = ? WHERE id = ?`,
		b.Name, b.Year, b.Month, b.Day, b.Hour, b.Minute, b.Lat, b.Lon, b.Place, b.Timezone,
		identityOf(b), b.ID)
	return oneRow(result, err)
}

// Get returns one chart, or ErrNotFound.
func (s *Store) Get(ctx context.Context, id int64) (model.BirthData, error) {
	b, err := scan(s.db.QueryRowContext(ctx, "SELECT "+columns+" FROM charts WHERE id = ?", id))
	if errors.Is(err, sql.ErrNoRows) {
		err = ErrNotFound
	}
	return b, wrap("get", err)
}

// List returns the charts whose name or place contains search, newest first.
// An empty search returns all of them. The result is never nil.
func (s *Store) List(ctx context.Context, search string) ([]model.BirthData, error) {
	// instr takes every character as itself, so % and _ need no escaping.
	rows, err := s.db.QueryContext(ctx, "SELECT "+columns+` FROM charts
		WHERE ?1 = '' OR instr(lower(name), lower(?1)) > 0 OR instr(lower(place), lower(?1)) > 0
		ORDER BY created_at DESC, id DESC`, trim(search))
	if err != nil {
		return nil, wrap("list", err)
	}
	defer rows.Close()
	list := []model.BirthData{}
	for rows.Next() {
		b, err := scan(rows)
		if err != nil {
			return nil, wrap("list", err)
		}
		list = append(list, b)
	}
	if err := rows.Err(); err != nil {
		return nil, wrap("list", err)
	}
	return list, nil
}

// Delete removes one chart for good, or returns ErrNotFound.
func (s *Store) Delete(ctx context.Context, id int64) error {
	result, err := s.db.ExecContext(ctx, "DELETE FROM charts WHERE id = ?", id)
	return wrap("delete", oneRow(result, err))
}

const columns = "id, name, year, month, day, hour, minute, lat, lon, place, timezone"

func scan(row interface{ Scan(...any) error }) (b model.BirthData, err error) {
	err = row.Scan(&b.ID, &b.Name, &b.Year, &b.Month, &b.Day, &b.Hour, &b.Minute,
		&b.Lat, &b.Lon, &b.Place, &b.Timezone)
	return b, err
}

func oneRow(result sql.Result, err error) error {
	if err != nil {
		return err
	}
	n, err := result.RowsAffected()
	if err == nil && n == 0 {
		err = ErrNotFound
	}
	return err
}

// clean trims the texts and refuses a birth that cannot be calculated.
func clean(b model.BirthData) (model.BirthData, error) {
	b.Name, b.Place = trim(b.Name), trim(b.Place)
	if b.Name == "" {
		return b, ErrName
	}
	_, err := engine.Moment(b)
	return b, err
}

// trim also drops the invisible marks that Thai text copied from the web
// carries, so that a name made only of them counts as empty.
func trim(s string) string {
	return strings.TrimFunc(s, func(r rune) bool {
		return unicode.IsSpace(r) || r == '\u200b' || r == '\ufeff'
	})
}

// identityOf is equal for two entries of the same person: same name, local
// birth time, timezone and coordinates to about a metre. The place name is left
// out, because the same spot can be written in many ways and the old database
// had none. The name comes last: no other part can hold a "|".
func identityOf(b model.BirthData) string {
	return fmt.Sprintf("%04d-%02d-%02d %02d:%02d|%s|%s|%s|%s", b.Year, b.Month, b.Day, b.Hour, b.Minute,
		coordinate(b.Lat), coordinate(b.Lon), b.Timezone, b.Name)
}

func coordinate(x float64) string {
	s := fmt.Sprintf("%.5f", x)
	if s == "-0.00000" {
		return "0.00000"
	}
	return s
}

// wrap names the action and turns SQLite codes into the errors above.
func wrap(action string, err error) error {
	if err == nil {
		return nil
	}
	var e *sqlite.Error
	if errors.As(err, &e) {
		var kind error
		switch code := e.Code(); {
		case code == sqlite3.SQLITE_CONSTRAINT_UNIQUE:
			kind = ErrDuplicate
		case code&0xff == sqlite3.SQLITE_BUSY:
			kind = ErrLocked
		case code&0xff == sqlite3.SQLITE_CORRUPT, code&0xff == sqlite3.SQLITE_NOTADB:
			kind = ErrCorrupt
		case code&0xff == sqlite3.SQLITE_READONLY:
			kind = ErrReadOnly
		}
		if kind != nil {
			return fmt.Errorf("store: %s: %w: %w", action, kind, err)
		}
	}
	return fmt.Errorf("store: %s: %w", action, err)
}
