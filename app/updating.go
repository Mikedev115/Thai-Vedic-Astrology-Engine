package main

import (
	"context"
	_ "embed"
	"encoding/json"
	"os"
	"path/filepath"
	"sync"
	"time"

	"aetoxastro/internal/export"
	"aetoxastro/internal/update"
)

// The version of the program is written in wails.json and nowhere else.
//
//go:embed wails.json
var project []byte

var version = func() update.Version {
	var p struct {
		Info struct {
			Version string `json:"productVersion"`
		} `json:"info"`
	}
	err := json.Unmarshal(project, &p)
	v, ok := update.ParseVersion(p.Info.Version)
	if err != nil || !ok { // TestVersion finds this before any user does
		panic("wails.json has no productVersion like 2.0.0")
	}
	return v
}()

// updater is the state of an update. docs/updating.md describes the steps.
type updater struct {
	source *update.Source
	note   string // file name of the update.Note
	exe    string
	start  func(exe string) error // starts the new version

	work  sync.Mutex // held while files beside the program change
	ready struct {   // a complete download; needs work
		release *update.Release
		path    string
	}

	mu     sync.Mutex
	offer  *update.Release    // of the last CheckUpdate, nil when there is nothing to install
	cancel context.CancelFunc // of the running download, else nil
}

func newUpdater() *updater {
	exe, _ := os.Executable() // without it the update says that it cannot replace the program
	return &updater{source: update.NewSource(version.String()), note: "update.json", exe: exe, start: startUpdated}
}

// UpdateInfo is the answer of CheckUpdate.
type UpdateInfo struct {
	Current string `json:"current"`
	Version string `json:"version"` // the newer version, "" when there is none
	Notes   string `json:"notes"`   // plain text
	Size    int64  `json:"size"`    // bytes, 0 when not known
	Manual  string `json:"manual"`  // why only the download page helps, "" when DownloadUpdate works
}

// AppVersion returns the version of this program, such as 2.0.0.
func (a *App) AppVersion() string { return version.String() }

// KnownUpdate returns the newer version the program knows of, or "". It asks
// GitHub at most once in 24 hours, and a failure only goes to the log.
func (a *App) KnownUpdate() string {
	found, _ := call(a, "KnownUpdate", func() (string, error) {
		note := update.ReadNote(a.notePath())
		if now := time.Now(); note.Due(now) {
			note.Checked = now
			a.keepNote(note) // before the answer, so that a failure counts too
			if r, err := a.updates.source.Latest(a.ctx); err != nil {
				a.log.failure("KnownUpdate", err)
			} else {
				note.Version = newer(r)
				a.keepNote(note)
			}
		}
		return note.Newer(version), nil
	})
	return found
}

func newer(r *update.Release) string {
	if r == nil || !r.Version.After(version) {
		return ""
	}
	return r.Version.String()
}

// CheckUpdate asks GitHub for the newest version.
func (a *App) CheckUpdate() (UpdateInfo, error) {
	return call(a, "CheckUpdate", func() (UpdateInfo, error) {
		u := a.updates
		r, err := u.source.Latest(a.ctx)
		if err != nil {
			return UpdateInfo{}, err
		}
		info := UpdateInfo{Current: version.String(), Version: newer(r)}
		a.keepNote(update.Note{Checked: time.Now(), Version: info.Version})
		var offer *update.Release
		if info.Version != "" {
			info.Notes, info.Size = r.Notes, r.Size
			if !r.Installable() {
				info.Manual = "รุ่นนี้ยังอัปเดตจากในโปรแกรมไม่ได้ กรุณาดาวน์โหลดจากหน้าเว็บ"
			} else if err := update.CanReplace(u.exe); err != nil {
				a.log.failure("CheckUpdate", err)
				info.Manual, _ = translate(err)
			} else {
				offer = r
			}
		}
		u.mu.Lock()
		u.offer = offer
		u.mu.Unlock()
		return info, nil
	})
}

// DownloadUpdate downloads the version CheckUpdate has found and checks the file.
// It emits update:progress from 0 to 1.
func (a *App) DownloadUpdate() error {
	return do(a, "DownloadUpdate", func() error {
		u := a.updates
		ctx, cancel := context.WithCancel(a.ctx)
		defer cancel()
		u.mu.Lock()
		offer := u.offer
		u.cancel = cancel
		u.mu.Unlock()
		if offer == nil {
			return say("ยังไม่มีรุ่นใหม่ให้ดาวน์โหลด กรุณาตรวจหารุ่นใหม่ก่อน")
		}
		u.work.Lock()
		defer u.work.Unlock()
		if err := ctx.Err(); err != nil {
			return err
		}
		if u.ready.release.Same(offer) {
			return nil // only the installation has failed before
		}
		u.drop()
		if err := update.CanReplace(u.exe); err != nil {
			return err
		}
		path, err := u.source.Download(ctx, offer, filepath.Dir(u.exe), func(done float64) { a.ui.emit("update:progress", done) })
		if err != nil {
			return err
		}
		u.ready.release, u.ready.path = offer, path
		return nil
	})
}

// drop deletes a download that is not installed. The caller holds work.
func (u *updater) drop() {
	if u.ready.path != "" {
		os.Remove(u.ready.path)
	}
	u.ready.release, u.ready.path = nil, ""
}

// CancelUpdate stops the running download, which then fails with ยกเลิกแล้ว.
func (a *App) CancelUpdate() {
	a.updates.mu.Lock()
	defer a.updates.mu.Unlock()
	if a.updates.cancel != nil {
		a.updates.cancel()
	}
}

// InstallUpdate puts the downloaded version in the place of this program, starts
// it and closes this one. After an error this program is still installed.
func (a *App) InstallUpdate() error {
	return do(a, "InstallUpdate", func() error {
		if !a.exporting.TryLock() { // held until the program closes, so that no export can start
			return say("กำลังส่งออกไฟล์อยู่ กรุณารอให้เสร็จก่อน แล้วอัปเดตอีกครั้ง")
		}
		defer a.exporting.Unlock()
		u := a.updates
		u.work.Lock()
		defer u.work.Unlock()
		if err := a.ctx.Err(); err != nil {
			return err
		}
		if u.ready.path == "" {
			return say("ยังไม่ได้ดาวน์โหลดรุ่นใหม่")
		}
		if err := u.ready.release.Verify(u.ready.path); err != nil {
			u.drop()
			return err
		}
		if err := update.Swap(u.exe, u.ready.path); err != nil {
			return err
		}
		if err := u.start(u.exe); err != nil {
			a.log.failure("InstallUpdate", err)
			if err := update.Undo(u.exe, u.ready.path); err != nil {
				return err
			}
			return update.ErrStart
		}
		a.log.line("InstallUpdate: " + version.String() + " was replaced by " + u.ready.release.Version.String())
		u.ready.release, u.ready.path = nil, ""
		if a.ctx.Err() == nil { // else it is closing already
			a.ui.quit()
		}
		return nil
	})
}

// OpenDownloadPage opens the page of the releases in the browser.
func (a *App) OpenDownloadPage() error {
	return do(a, "OpenDownloadPage", func() error { return a.ui.open(update.Page) })
}

// sweepUpdate removes what the last update has left, once this version has shown
// that it works.
func (a *App) sweepUpdate() {
	if a.updates.exe == "" {
		return
	}
	a.updates.work.Lock()
	defer a.updates.work.Unlock()
	if err := update.Sweep(a.updates.exe); err != nil { // the next start tries again
		a.log.failure("sweepUpdate", err)
	}
}

// endUpdate waits until no file beside the program changes any more, and keeps it
// so. The program must not end between two steps of an installation.
func (a *App) endUpdate(end time.Time) {
	for !a.updates.work.TryLock() {
		if time.Now().After(end) {
			return
		}
		time.Sleep(20 * time.Millisecond)
	}
	a.updates.drop()
}

// notePath is not in settings.json, which the export writes.
func (a *App) notePath() string { return filepath.Join(a.dir, a.updates.note) }

func (a *App) keepNote(n update.Note) {
	if err := a.writeOwn(a.notePath(), n); err != nil {
		a.log.failure("update note", err)
	}
}

// writeOwn replaces one of the small files of the app.
func (a *App) writeOwn(path string, value any) error {
	data, err := json.Marshal(value)
	if err != nil {
		return err
	}
	if err := os.MkdirAll(a.dir, 0o700); err != nil {
		return err
	}
	return export.WriteFile(path, data)
}
