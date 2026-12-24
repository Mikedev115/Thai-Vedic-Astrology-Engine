package store

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"io"
	"net/url"
	"os"
	"path/filepath"
	"time"

	"modernc.org/sqlite"
	sqlite3 "modernc.org/sqlite/lib"

	"aetoxastro/internal/engine"
	"aetoxastro/internal/model"
)

var (
	// ErrMissing is the reason of a skipped row with an empty column.
	ErrMissing = errors.New("missing or unreadable")
	// ErrNoTable means that the file is a database without the old charts.
	ErrNoTable = errors.New("the file has no saved_charts table")
	// ErrUnfinished means that the old program was stopped while writing. Only
	// a program with write access can repair that.
	ErrUnfinished = errors.New("the old database has unfinished changes: open and close the old program once, then import again")
)

// oldTimezone is what the old app stored when nothing else was given.
const oldTimezone = "Asia/Bangkok"

// ImportResult tells what happened to each row of the old database.
type ImportResult struct {
	Imported int       `json:"imported"`
	Present  int       `json:"present"`  // already here, or twice in the old file
	Skipped  []RowNote `json:"skipped"`  // not imported
	Adjusted []RowNote `json:"adjusted"` // imported after a repair the user should check
}

// RowNote is a remark about one old row.
type RowNote struct {
	ID     int64  `json:"id"` // in the old database, 0 when unreadable
	Name   string `json:"name"`
	Reason string `json:"reason"`
	Err    error  `json:"-"` // the cause of a skip, or the Repair that was made
}

// RepairKind says what the import changed in a row.
type RepairKind string

const (
	RepairYear     RepairKind = "year"     // a Buddhist year, now CE
	RepairTimezone RepairKind = "timezone" // no timezone, so the default one
)

// Repair is one change the user should check. It is not a failure, but stands in
// RowNote.Err like one. The fields after Kind belong to one kind each.
type Repair struct {
	Kind     RepairKind
	BE, CE   int    // RepairYear
	Timezone string // RepairTimezone
}

func (r Repair) Error() string {
	switch r.Kind {
	case RepairYear:
		return fmt.Sprintf("year %d read as Buddhist era, %d CE", r.BE, r.CE)
	case RepairTimezone:
		return "no timezone, taken as " + r.Timezone
	}
	return string(r.Kind)
}

// OldPaths returns the old databases that exist: the one of the installed app,
// then the one of the source folder. An empty projectRoot leaves out the second.
func OldPaths(projectRoot string) []string {
	var paths []string
	if dir, err := os.UserConfigDir(); err == nil {
		paths = append(paths, filepath.Join(dir, "AetoxAstro", "data", "astrology.db"))
	}
	if projectRoot != "" {
		paths = append(paths, filepath.Join(projectRoot, "backend", "data", "astrology.db"))
	}
	found := []string{}
	for _, p := range paths {
		if info, err := os.Stat(p); err == nil && info.Mode().IsRegular() {
			found = append(found, p)
		}
	}
	return found
}

// ImportOld copies the people of an old database into this one. The old file is
// only read. A row that cannot be used is skipped and reported; any other error
// means that nothing was imported.
//
// Importing again adds nothing, also when an imported chart was corrected in
// the meantime. A chart that was deleted here does come back.
func (s *Store) ImportOld(ctx context.Context, oldPath string) (ImportResult, error) {
	rows, err := readOld(ctx, oldPath)
	if err != nil {
		return ImportResult{}, wrap("import: read old database", err)
	}
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return ImportResult{}, wrap("import", err)
	}
	defer tx.Rollback()
	result := ImportResult{Skipped: []RowNote{}, Adjusted: []RowNote{}}
	for _, row := range rows {
		note := RowNote{ID: row.birth.ID, Name: row.birth.Name}
		b, err := row.birth, row.err
		if err == nil {
			b.ID = 0
			b, err = clean(b)
		}
		if err != nil {
			note.Reason, note.Err = err.Error(), err
			result.Skipped = append(result.Skipped, note)
			continue
		}
		added, err := importRow(ctx, tx, b, row.created)
		if err != nil {
			return ImportResult{}, wrap("import", err)
		}
		if !added {
			result.Present++
			continue
		}
		result.Imported++
		for _, repair := range row.repairs {
			note.Reason, note.Err = repair.Error(), repair
			result.Adjusted = append(result.Adjusted, note)
		}
	}
	if err := tx.Commit(); err != nil {
		return ImportResult{}, wrap("import", err)
	}
	return result, nil
}

func importRow(ctx context.Context, tx *sql.Tx, b model.BirthData, created time.Time) (added bool, err error) {
	identity := identityOf(b)
	var id int64
	err = tx.QueryRowContext(ctx, "SELECT id FROM charts WHERE identity = ?1 OR imported_as = ?1", identity).Scan(&id)
	if errors.Is(err, sql.ErrNoRows) {
		_, err = insert(ctx, tx, b, identity, created)
		return err == nil, err
	}
	if err != nil {
		return false, err
	}
	// Remember a chart typed by hand too, in case it is corrected later.
	_, err = tx.ExecContext(ctx, "UPDATE charts SET imported_as = ? WHERE id = ? AND imported_as = ''", identity, id)
	return false, err
}

type oldRow struct {
	birth   model.BirthData // ID is the old one
	created time.Time
	repairs []Repair
	err     error // the row is unusable
}

func readOld(ctx context.Context, path string) ([]oldRow, error) {
	options, err := oldOptions(path)
	if err != nil {
		return nil, err
	}
	db, err := openFile(path, busyTimeout, options)
	if err != nil {
		return nil, err
	}
	defer db.Close()

	list, err := queryOld(ctx, db)
	var e *sqlite.Error
	if errors.As(err, &e) && e.Code()&0xff == sqlite3.SQLITE_READONLY {
		err = fmt.Errorf("%w: %w", ErrUnfinished, err)
	}
	return list, err
}

// oldOptions picks how to open the old file without changing anything. Normally
// that is mode=ro, which respects the lock of a running old app. A file in WAL
// mode would get helper files next to it, so it is opened as immutable, which
// is right only when no changes wait in a -wal file.
func oldOptions(path string) (url.Values, error) {
	f, err := os.Open(path)
	if err != nil {
		return nil, err
	}
	defer f.Close()
	options := url.Values{"mode": {"ro"}}
	header := make([]byte, 20)
	if _, err := io.ReadFull(f, header); err != nil {
		return options, nil // too short: SQLite says what is wrong with it
	}
	if header[18] == 2 || header[19] == 2 { // read and write format version, 2 is WAL
		if info, err := os.Stat(path + "-wal"); err == nil && info.Size() > 0 {
			return nil, ErrUnfinished
		}
		options.Set("immutable", "1")
	}
	return options, nil
}

func queryOld(ctx context.Context, db *sql.DB) ([]oldRow, error) {
	var tables int
	err := db.QueryRowContext(ctx, "SELECT count(*) FROM sqlite_master WHERE type = 'table' AND name = 'saved_charts'").Scan(&tables)
	if err != nil {
		return nil, err
	}
	if tables == 0 {
		return nil, ErrNoTable
	}
	// All columns, read by name and without fixed types: SQLite lets any row
	// hold any type, and one odd value must not stop the others.
	rows, err := db.QueryContext(ctx, "SELECT * FROM saved_charts ORDER BY rowid")
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	names, err := rows.Columns()
	if err != nil {
		return nil, err
	}
	var list []oldRow
	for rows.Next() {
		values := make([]any, len(names))
		targets := make([]any, len(names))
		for i := range values {
			targets[i] = &values[i]
		}
		if err := rows.Scan(targets...); err != nil {
			return nil, err
		}
		row := make(map[string]any, len(names))
		for i, name := range names {
			row[name] = values[i]
		}
		list = append(list, parseOld(row))
	}
	return list, rows.Err()
}

func parseOld(row map[string]any) (r oldRow) {
	b := &r.birth
	b.ID, _ = row["id"].(int64)
	b.Name, _ = row["name"].(string) // an empty name is refused by clean
	if created, ok := row["created_at"].(time.Time); ok {
		r.created = created
	} else {
		r.created = time.Now()
	}

	for _, field := range []struct {
		name   string
		target *int
	}{{"year", &b.Year}, {"month", &b.Month}, {"day", &b.Day}, {"hour", &b.Hour}, {"minute", &b.Minute}} {
		v, ok := row[field.name].(int64)
		if !ok {
			r.err = fmt.Errorf("%s: %w", field.name, ErrMissing)
			return r
		}
		*field.target = int(v)
	}
	for _, field := range []struct {
		name   string
		target *float64
	}{{"lat", &b.Lat}, {"lon", &b.Lon}} {
		switch v := row[field.name].(type) {
		case float64:
			*field.target = v
		case int64:
			*field.target = float64(v)
		default:
			r.err = fmt.Errorf("%s: %w", field.name, ErrMissing)
			return r
		}
	}

	// Nobody was born after the last year the engine knows, so such a year can
	// only be Buddhist era. An impossible result is refused by clean.
	if b.Year > engine.MaxYear {
		r.repairs = append(r.repairs, Repair{Kind: RepairYear, BE: b.Year, CE: b.Year - 543})
		b.Year -= 543
	}
	b.Timezone, _ = row["timezone"].(string)
	if b.Timezone = trim(b.Timezone); b.Timezone == "" {
		b.Timezone = oldTimezone
		r.repairs = append(r.repairs, Repair{Kind: RepairTimezone, Timezone: oldTimezone})
	}
	return r
}
