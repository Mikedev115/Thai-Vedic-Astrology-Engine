package store

import (
	"context"
	"database/sql"
	"fmt"
)

// applicationID marks a file as ours in the SQLite header ("AETX").
const applicationID = 0x41455458

// migrations[n] takes a file from version n to n+1; PRAGMA user_version holds
// the version. Never change an entry that has shipped: add a new one.
//
// identity is what makes two rows the same person, see identityOf. imported_as
// is the identity a row had in the old database, so that a person corrected
// after an import does not come back from the next one.
var migrations = []string{
	fmt.Sprintf(`
	PRAGMA application_id = %d;
	CREATE TABLE charts (
		id          INTEGER PRIMARY KEY AUTOINCREMENT, -- a deleted id is never used again
		name        TEXT    NOT NULL,
		year        INTEGER NOT NULL,
		month       INTEGER NOT NULL,
		day         INTEGER NOT NULL,
		hour        INTEGER NOT NULL,
		minute      INTEGER NOT NULL,
		lat         REAL    NOT NULL,
		lon         REAL    NOT NULL,
		place       TEXT    NOT NULL,
		timezone    TEXT    NOT NULL,
		identity    TEXT    NOT NULL UNIQUE,
		imported_as TEXT    NOT NULL,
		created_at  TEXT    NOT NULL -- UTC, in timeLayout
	);
	CREATE INDEX charts_imported_as ON charts (imported_as);`, applicationID),
}

type queryer interface {
	QueryRowContext(ctx context.Context, query string, args ...any) *sql.Row
}

// version returns the schema version, 0 for a new file. It refuses a file that
// belongs to another program or to a newer version of this one.
func version(ctx context.Context, q queryer, latest int) (int, error) {
	// One statement, so that another process cannot create the schema between
	// the three readings.
	var v, app, objects int
	err := q.QueryRowContext(ctx, `SELECT
		(SELECT user_version FROM pragma_user_version),
		(SELECT application_id FROM pragma_application_id),
		(SELECT count(*) FROM sqlite_master)`).Scan(&v, &app, &objects)
	switch {
	case err != nil:
		return 0, err
	case v == 0 && app == 0 && objects == 0:
		return 0, nil
	case app != applicationID:
		return 0, ErrForeign
	case v > latest:
		return 0, fmt.Errorf("%w: version %d, this program knows %d", ErrNewer, v, latest)
	}
	return v, nil
}

// migrate brings the file to the last version in one transaction: a step that
// fails leaves the file as it was.
func migrate(ctx context.Context, db *sql.DB, steps []string) error {
	v, err := version(ctx, db, len(steps))
	if err != nil || v == len(steps) {
		return err
	}
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	// Another process may have done the work while this one waited for the lock.
	if v, err = version(ctx, tx, len(steps)); err != nil {
		return err
	}
	for ; v < len(steps); v++ {
		if _, err := tx.ExecContext(ctx, steps[v]); err != nil {
			return fmt.Errorf("upgrade to version %d: %w", v+1, err)
		}
		if _, err := tx.ExecContext(ctx, fmt.Sprintf("PRAGMA user_version = %d", v+1)); err != nil {
			return err
		}
	}
	return tx.Commit()
}
