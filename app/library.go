package main

import (
	"errors"
	"path/filepath"

	"aetoxastro/internal/engine"
	"aetoxastro/internal/store"
)

// LibraryStatus says whether the saved charts can be used.
type LibraryStatus struct {
	State string `json:"state"` // ok, damaged, locked, readonly, newer or other
	Path  string `json:"path"`  // the chart file
	Kept  string `json:"kept"`  // after ResetLibrary: where the damaged file is now
}

func (a *App) chartPath() string { return filepath.Join(a.dir, "charts.db") }

// openCharts opens the chart file once. A failure is not kept, so the next call
// tries again.
func (a *App) openCharts() (*store.Store, error) {
	a.storeMu.Lock()
	defer a.storeMu.Unlock()
	if a.charts == nil {
		if err := a.openLocked(); err != nil {
			return nil, err
		}
	}
	return a.charts, nil
}

// openLocked opens the chart file and keeps a copy of it, at most one a day. The
// caller holds storeMu, and a.charts is nil.
func (a *App) openLocked() error {
	if err := a.ctx.Err(); err != nil {
		return err
	}
	s, err := store.Open(a.chartPath())
	if err != nil {
		return err
	}
	if err := s.Backup(a.ctx); err != nil { // the charts themselves are fine
		a.log.failure("backup", err)
	}
	a.charts = s
	return nil
}

// closeLocked closes the chart file. The caller holds storeMu.
func (a *App) closeLocked() {
	if a.charts != nil {
		a.charts.Close()
		a.charts = nil
	}
}

// LibraryStatus looks at the chart file as it is on the disk now.
func (a *App) LibraryStatus() (LibraryStatus, error) {
	return call(a, "LibraryStatus", func() (LibraryStatus, error) {
		a.storeMu.Lock()
		defer a.storeMu.Unlock()
		if err := a.ctx.Err(); err != nil {
			return LibraryStatus{}, err
		}
		status, err := a.lookAtLibrary()
		if err != nil {
			a.log.failure("LibraryStatus", err)
		}
		return status, nil
	})
}

// lookAtLibrary returns the state of the chart file and its cause, which is nil
// when the file is fine. The caller holds storeMu.
func (a *App) lookAtLibrary() (LibraryStatus, error) {
	// A fresh look, because an open file can answer from memory.
	s, err := store.Open(a.chartPath())
	if err == nil {
		err = s.Writable(a.ctx)
		s.Close()
	} else if errors.Is(err, store.ErrCorrupt) {
		a.closeLocked()
	}
	status := LibraryStatus{State: "ok", Path: a.chartPath()}
	if err != nil {
		status.State = "other"
		for _, k := range []struct {
			err   error
			state string
		}{
			{store.ErrCorrupt, "damaged"}, {store.ErrLocked, "locked"},
			{store.ErrReadOnly, "readonly"}, {store.ErrNewer, "newer"},
		} {
			if errors.Is(err, k.err) {
				status.State = k.state
				break
			}
		}
	}
	return status, err
}

// ResetLibrary puts a damaged chart file aside and starts an empty library. It
// refuses any other file.
func (a *App) ResetLibrary() (LibraryStatus, error) {
	return call(a, "ResetLibrary", func() (LibraryStatus, error) {
		a.storeMu.Lock()
		defer a.storeMu.Unlock()
		if err := a.ctx.Err(); err != nil {
			return LibraryStatus{}, err
		}
		_, err := a.lookAtLibrary() // closes the file when it is damaged
		if err == nil {
			return LibraryStatus{}, store.ErrNotDamaged
		}
		if !errors.Is(err, store.ErrCorrupt) {
			return LibraryStatus{}, err
		}
		kept, err := store.Reset(a.chartPath())
		if err != nil {
			return LibraryStatus{}, err
		}
		a.log.line("ResetLibrary: the damaged chart file was put aside")
		if err := a.openLocked(); err != nil {
			return LibraryStatus{}, err
		}
		return LibraryStatus{State: "ok", Path: a.chartPath(), Kept: kept}, nil
	})
}

// ZoneOffset is a distance from UTC and the moment from which it holds.
type ZoneOffset struct {
	From    int64 `json:"from"`    // Unix seconds
	Seconds int   `json:"seconds"` // east of UTC
}

// ZoneOffsets lists every offset of a timezone in time order, from the same data
// that the charts are calculated with. The browser has data of its own, which
// can be older or newer.
func (a *App) ZoneOffsets(timezone string) ([]ZoneOffset, error) {
	return call(a, "ZoneOffsets", func() ([]ZoneOffset, error) {
		found, err := engine.Offsets(timezone)
		if err != nil {
			return nil, err
		}
		out := make([]ZoneOffset, len(found))
		for i, o := range found {
			out[i] = ZoneOffset{o.From.Unix(), o.Seconds}
		}
		return out, nil
	})
}
