package main

import (
	"context"
	"fmt"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"aetoxastro/internal/apicore"
	"aetoxastro/internal/export"
	"aetoxastro/internal/model"
	"aetoxastro/internal/places"
	"aetoxastro/internal/reading"
	"aetoxastro/internal/scan"
	"aetoxastro/internal/store"
	"aetoxastro/internal/taksa"
)

const appTitle = "Astro"

// dataFolder holds the charts, settings and log.
func dataFolder() string {
	if path, err := store.DefaultPath(); err == nil {
		return filepath.Dir(path)
	}
	return filepath.Join(os.TempDir(), appTitle) // only when Windows has no folder for us
}

// desktop is what the service needs from the window, so that tests run without
// one.
type desktop interface {
	emit(event string, data any)
	// askSave returns "" when the user closes the dialog.
	askSave(folder, name string, filter fileFilter) (string, error)
	open(path string) error
	reveal(path string) error
	// ask shows a question with the buttons Yes and No.
	ask(title, text string) (answer, error)
	// quit closes the window as the user would.
	quit()
}

type answer int

const (
	noAnswer answer = iota
	yes
	no
)

type fileFilter struct{ name, pattern string }

// App holds the methods the UI calls. Every exported method is bound, any number
// of them can run at once, and every error they return is a Thai sentence for
// the user. docs/ui-contract.md is the contract.
type App struct {
	dir    string // charts, settings and log
	ui     desktop
	log    *logFile
	online *places.Online

	ctx  context.Context // ends when the app closes
	stop context.CancelFunc

	storeMu sync.Mutex
	charts  *store.Store // opened by the first call that needs it

	scanMu  sync.Mutex
	running *scanJob

	exporting    sync.Mutex
	exportMu     sync.Mutex
	cancelExport context.CancelFunc // of the running export, else nil
	writing      chan struct{}      // closed when the file being written is done, else nil
	asking       atomic.Bool        // the question of mayClose is open
	filesMu      sync.Mutex
	files        map[string]bool // written in this session, see fileKey
	exporter     export.Exporter

	updates *updater
}

type scanJob struct {
	ctx    context.Context
	cancel context.CancelFunc
	done   chan struct{}
}

func newApp(dir string, ui desktop) *App {
	a := &App{dir: dir, ui: ui, log: newLog(dir), online: places.NewOnline(), files: map[string]bool{},
		exporter: export.Exporter{Work: filepath.Join(dir, "Export")}, updates: newUpdater()}
	a.ctx, a.stop = context.WithCancel(context.Background())
	return a
}

const (
	shutdownLimit = 5 * time.Second
	sweepLimit    = time.Second // at least, for what an export has left
)

// mayClose reports whether the window may close. While a file is being written
// the user chooses between waiting for it and giving it up.
func (a *App) mayClose() bool {
	if !a.isWriting() {
		return true
	}
	if !a.asking.CompareAndSwap(false, true) {
		return false // asked already
	}
	defer a.asking.Store(false)
	got, err := a.ui.ask("ปิด "+appTitle, "กำลังส่งออกไฟล์อยู่ ต้องการรอให้เสร็จก่อนหรือไม่\n\n"+
		"ใช่ (Yes) = รอให้ส่งออกเสร็จ แล้วค่อยปิดอีกครั้ง\n"+
		"ไม่ใช่ (No) = ยกเลิกการส่งออก แล้วปิดโปรแกรม")
	if err != nil {
		a.log.failure("mayClose", err)
	}
	if got != no {
		return false
	}
	a.CancelExport()
	return true
}

func (a *App) isWriting() bool {
	a.exportMu.Lock()
	defer a.exportMu.Unlock()
	return a.writing != nil
}

// startWriting marks the time in which closing the app would lose a file.
func (a *App) startWriting() (done func(), err error) {
	a.exportMu.Lock()
	defer a.exportMu.Unlock()
	if err := a.ctx.Err(); err != nil { // shutdown does not wait for this one
		return nil, err
	}
	writing := make(chan struct{})
	a.writing = writing
	return func() {
		a.exportMu.Lock()
		defer a.exportMu.Unlock()
		a.writing = nil
		close(writing)
	}, nil
}

// shutdown stops what is still running, waits a limited time until it has cleaned
// up, and closes the chart file.
func (a *App) shutdown() {
	a.stop()
	end := time.Now().Add(shutdownLimit)
	limit := time.After(shutdownLimit)
	a.scanMu.Lock()
	job := a.running
	a.scanMu.Unlock()
	if job != nil {
		select {
		case <-job.done:
		case <-limit:
		}
	}
	a.exportMu.Lock()
	writing := a.writing
	a.exportMu.Unlock()
	if writing != nil {
		select {
		case <-writing:
		case <-time.After(time.Until(end)):
		}
	}
	a.endUpdate(end)
	a.exporter.Sweep(max(time.Until(end), sweepLimit))
	a.storeMu.Lock()
	defer a.storeMu.Unlock()
	a.closeLocked()
}

// call runs the body of a bound method: it stops panics, logs what is not the
// fault of the user and puts the error into Thai.
func call[T any](a *App, method string, body func() (T, error)) (out T, err error) {
	var none T
	defer func() {
		if r := recover(); r != nil {
			a.log.panicked(method, r)
			out, err = none, say(msgGeneral)
		}
	}()
	out, err = body()
	if err != nil {
		text, unexpected := translate(err)
		if unexpected {
			a.log.failure(method, err)
		}
		return none, say(text)
	}
	return out, nil
}

// do is call for a method without a result.
func do(a *App, method string, body func() error) error {
	_, err := call(a, method, func() (struct{}, error) { return struct{}{}, body() })
	return err
}

const maxText = apicore.MaxText // characters of a name, a place or a search

func checkText(texts ...string) error { return apicore.CheckText(texts...) }

// Names returns the Thai names, for the UI to read once at the start.
func (a *App) Names() (Names, error) {
	return call(a, "Names", func() (Names, error) { return allNames(), nil })
}

// Read calculates one chart and saves nothing.
func (a *App) Read(b model.BirthData) (ChartView, error) {
	return call(a, "Read", func() (ChartView, error) {
		if err := checkText(b.Name, b.Place); err != nil {
			return ChartView{}, err
		}
		return read(b)
	})
}

// Compare reads the compatibility of two people.
func (a *App) Compare(first, second model.BirthData) (CompareView, error) {
	return call(a, "Compare", func() (CompareView, error) {
		if err := checkText(first.Name, first.Place, second.Name, second.Place); err != nil {
			return CompareView{}, err
		}
		return compare(first, second)
	})
}

// TransitAt reads the sky of one moment on the houses of a natal chart.
func (a *App) TransitAt(natal model.BirthData, at time.Time) (scan.Transit, error) {
	return call(a, "TransitAt", func() (scan.Transit, error) {
		c, err := reading.Of(natal)
		if err != nil {
			return scan.Transit{}, about("ดวงกำเนิด", err)
		}
		return scan.At(c, at)
	})
}

// SkyAt reads the sky of one moment without anybody's chart: no houses and no
// aspects.
func (a *App) SkyAt(at time.Time) (scan.Transit, error) {
	return call(a, "SkyAt", func() (scan.Transit, error) { return scan.Sky(at) })
}

const (
	maxPath   = 1000                     // moments of one SkyPath
	maxEvents = 2 * 366 * 24 * time.Hour // the longest period of one SkyEvents
)

// SkyPath gives the longitudes of the planets, in model.Planets order, at count
// moments that are minutes apart. The screen moves the planets along them.
func (a *App) SkyPath(from time.Time, minutes, count int) ([][]float64, error) {
	return call(a, "SkyPath", func() ([][]float64, error) {
		if minutes < 1 || minutes > 7*24*60 || count < 1 || count > maxPath {
			return nil, fmt.Errorf("SkyPath: %d steps of %d minutes", count, minutes)
		}
		return scan.Path(from, time.Duration(minutes)*time.Minute, count)
	})
}

// SkyPaces says for count days in a row how each planet moves, in model.Planets
// order: usual, back (พักร), slow (มนท์) or fast (เสริด), by Suriyayat.
func (a *App) SkyPaces(from time.Time, count int) ([][]model.Pace, error) {
	return call(a, "SkyPaces", func() ([][]model.Pace, error) {
		if count < 1 || count > maxPath {
			return nil, fmt.Errorf("SkyPaces: %d days", count)
		}
		return scan.Paces(from, count)
	})
}

// SkyEvents finds every event of a short period without anybody's chart. The
// timeline asks for it, so it neither waits for Scan nor stops it.
func (a *App) SkyEvents(from, to time.Time) ([]model.TransitEvent, error) {
	return call(a, "SkyEvents", func() ([]model.TransitEvent, error) {
		if to.Sub(from) > maxEvents {
			return nil, scan.ErrTooLong
		}
		r, err := scan.Run(a.ctx, model.ScanRequest{From: from, To: to, Bodies: model.Planets}, nil)
		return r.Events, err
	})
}

// Scan finds the transit events of a period. It emits scan:progress from 0 to 1.
func (a *App) Scan(req model.ScanRequest) (model.ScanResult, error) {
	return call(a, "Scan", func() (model.ScanResult, error) {
		if err := checkText(req.Natal.Name, req.Natal.Place); err != nil {
			return model.ScanResult{}, err
		}
		job, err := a.startScan()
		if err != nil {
			return model.ScanResult{}, err
		}
		defer a.endScan(job)
		shown := -1.0
		result, err := scan.Run(job.ctx, req, func(done float64) {
			if done >= 1 || done-shown >= 0.01 { // no flood of events
				shown = done
				a.ui.emit("scan:progress", done)
			}
		})
		if err == nil { // cancelled in the last moment
			err = job.ctx.Err()
		}
		return result, err
	})
}

// startScan lets one scan run at a time. One that was cancelled ends in a
// moment, so a new scan waits for it instead of failing.
func (a *App) startScan() (*scanJob, error) {
	a.scanMu.Lock()
	defer a.scanMu.Unlock()
	for a.running != nil {
		old := a.running
		if old.ctx.Err() == nil {
			return nil, say("กำลังค้นหาอยู่ กรุณารอให้เสร็จหรือกดยกเลิกก่อน")
		}
		a.scanMu.Unlock()
		<-old.done
		a.scanMu.Lock()
	}
	job := &scanJob{done: make(chan struct{})}
	job.ctx, job.cancel = context.WithCancel(a.ctx)
	a.running = job
	return job, nil
}

func (a *App) endScan(job *scanJob) {
	a.scanMu.Lock()
	defer a.scanMu.Unlock()
	job.cancel()
	a.running = nil
	close(job.done)
}

// CancelScan stops the running scan, which then fails with ยกเลิกแล้ว.
func (a *App) CancelScan() {
	a.scanMu.Lock()
	defer a.scanMu.Unlock()
	if a.running != nil {
		a.running.cancel()
	}
}

// CheckName sorts the letters of a name into the Taksa places of a birth.
func (a *App) CheckName(name string, b model.BirthData) (taksa.NameCheck, error) {
	return call(a, "CheckName", func() (taksa.NameCheck, error) {
		if err := checkText(name); err != nil {
			return taksa.NameCheck{}, err
		}
		if strings.TrimSpace(name) == "" {
			return taksa.NameCheck{}, store.ErrName
		}
		c, err := reading.Of(b)
		if err != nil {
			return taksa.NameCheck{}, err
		}
		return taksa.CheckName(name, *c.Taksa), nil
	})
}

// People lists the saved charts whose name or place holds search, newest first.
func (a *App) People(search string) ([]model.BirthData, error) {
	return call(a, "People", func() ([]model.BirthData, error) {
		if err := checkText(search); err != nil {
			return nil, err
		}
		s, err := a.openCharts()
		if err != nil {
			return nil, err
		}
		return s.List(a.ctx, search)
	})
}

// SavePerson adds a chart with ID 0 and replaces the one with any other ID.
func (a *App) SavePerson(b model.BirthData) (model.BirthData, error) {
	return call(a, "SavePerson", func() (model.BirthData, error) {
		if err := checkText(b.Name, b.Place); err != nil {
			return model.BirthData{}, err
		}
		s, err := a.openCharts()
		if err != nil {
			return model.BirthData{}, err
		}
		return s.Save(a.ctx, b)
	})
}

// DeletePerson removes one saved chart.
func (a *App) DeletePerson(id int64) error {
	return do(a, "DeletePerson", func() error {
		s, err := a.openCharts()
		if err != nil {
			return err
		}
		return s.Delete(a.ctx, id)
	})
}

// OldDatabases lists the databases of the old app on this machine. It only
// looks whether they exist.
func (a *App) OldDatabases() ([]string, error) {
	return call(a, "OldDatabases", func() ([]string, error) { return oldDatabases(), nil })
}

func oldDatabases() []string { return store.OldPaths(sourceFolder()) }

// sourceFolder is the folder of the old project when this program runs from
// inside it, else "".
func sourceFolder() string {
	exe, err := os.Executable()
	if err != nil {
		return ""
	}
	dir := filepath.Dir(exe) // app/build/bin
	for range 4 {
		if info, err := os.Stat(filepath.Join(dir, "backend", "data")); err == nil && info.IsDir() {
			return dir
		}
		dir = filepath.Dir(dir)
	}
	return ""
}

// ImportOld copies the people of one of OldDatabases into the saved charts.
func (a *App) ImportOld(path string) (store.ImportResult, error) {
	return call(a, "ImportOld", func() (store.ImportResult, error) {
		if !slices.ContainsFunc(oldDatabases(), func(p string) bool { return strings.EqualFold(p, filepath.Clean(path)) }) {
			return store.ImportResult{}, say("ไม่พบฐานข้อมูลของโปรแกรมเดิม")
		}
		s, err := a.openCharts()
		if err != nil {
			return store.ImportResult{}, err
		}
		result, err := s.ImportOld(a.ctx, path)
		if err != nil {
			return store.ImportResult{}, about("ฐานข้อมูลเดิม", err)
		}
		thaiNotes(&result)
		return result, nil
	})
}

const maxPlaces = 20

// Place is a place of birth to choose from.
//
// Kept as a local type: the existing tests build it with unkeyed fields and
// go vet flags unkeyed literals of a type aliased from another package.
type Place struct {
	Name     string  `json:"name"`     // เมืองเชียงใหม่
	Province string  `json:"province"` // เชียงใหม่
	Lat      float64 `json:"lat"`
	Lon      float64 `json:"lon"`
	Timezone string  `json:"timezone"` // "" when not known, then the user has to choose
}

func placeList(found []places.Place) []Place {
	out := make([]Place, len(found))
	for i, p := range found {
		out[i] = Place(p)
	}
	return out
}

// AllPlaces lists every place of Thailand that comes with the app, province by
// province, the capital district first.
func (a *App) AllPlaces() ([]Place, error) {
	return call(a, "AllPlaces", func() ([]Place, error) { return placeList(places.All()), nil })
}

// Places searches the places of Thailand that come with the app.
func (a *App) Places(query string) ([]Place, error) {
	return call(a, "Places", func() ([]Place, error) {
		if err := checkText(query); err != nil {
			return nil, err
		}
		return placeList(places.Search(query, maxPlaces)), nil
	})
}

// PlacesOnline searches the whole world with OpenStreetMap. It sends the text
// and nothing else, and only runs when the user asks for it.
func (a *App) PlacesOnline(query string) ([]Place, error) {
	return call(a, "PlacesOnline", func() ([]Place, error) {
		if err := checkText(query); err != nil {
			return nil, err
		}
		if strings.TrimSpace(query) == "" {
			return nil, say("กรุณาพิมพ์ชื่อสถานที่")
		}
		found, err := a.online.Search(a.ctx, query)
		return placeList(found), err
	})
}
