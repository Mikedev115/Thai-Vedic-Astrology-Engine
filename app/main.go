// Command app is Aetox Astro: a Wails window around the packages in internal.
// docs/ui-contract.md lists what the UI may call.
package main

import (
	"context"
	"embed"
	"io/fs"
	"os"
	"path/filepath"
	"sync"

	"github.com/wailsapp/go-webview2/pkg/edge"
	"github.com/wailsapp/wails/v2"
	"github.com/wailsapp/wails/v2/pkg/options"
	"github.com/wailsapp/wails/v2/pkg/options/assetserver"
	"github.com/wailsapp/wails/v2/pkg/options/windows"
	"github.com/wailsapp/wails/v2/pkg/runtime"

	"aetoxastro/internal/store"
)

const appTitle = "Aetox Astro"

const startWidth, startHeight = 1280, 820

//go:embed all:frontend/dist
var built embed.FS

//go:embed placeholder
var placeholder embed.FS

// assets is the built UI, or the placeholder page when there is none yet.
func assets() fs.FS {
	ui, err := fs.Sub(built, "frontend/dist")
	if err == nil {
		if _, err = fs.Stat(ui, "index.html"); err == nil {
			return ui
		}
	}
	page, _ := fs.Sub(placeholder, "placeholder")
	return page
}

func main() {
	waitAfterUpdate()
	dir := filepath.Join(os.TempDir(), appTitle) // only when Windows has no folder for us
	if path, err := store.DefaultPath(); err == nil {
		dir = filepath.Dir(path)
	}
	window := newWindow()
	app := newApp(dir, window)
	start := newStarter(dir, app.log)
	edge.BeforeEmbed, edge.StartFailed = start.begin, start.fail
	var sweep sync.Once // the page can load again

	err := wails.Run(&options.App{
		Title:            appTitle,
		Width:            startWidth,
		Height:           startHeight,
		MinWidth:         960,
		MinHeight:        640,
		BackgroundColour: background(),
		AssetServer:      &assetserver.Options{Assets: assets()},
		Bind:             []any{app},
		OnStartup: func(ctx context.Context) {
			window.start(ctx)
			app.exporter.Sweep(0) // what a killed export has left
		},
		OnDomReady: func(context.Context) {
			start.done()
			sweep.Do(func() { go app.sweepUpdate() })
		},
		OnBeforeClose: func(context.Context) bool { return !app.mayClose() },
		OnShutdown:    func(context.Context) { app.shutdown() },
		SingleInstanceLock: &options.SingleInstanceLock{
			UniqueId:               "aetox-astro-6b0f0c1e",
			OnSecondInstanceLaunch: func(options.SecondInstanceData) { window.raise() },
		},
		Windows: &windows.Options{
			Theme:               windows.SystemDefault,
			WebviewUserDataPath: start.folder,
			Messages:            thaiMessages(),
		},
	})
	if err != nil {
		app.log.failure("start", err)
		os.Exit(1)
	}
}

// thaiMessages are the dialogs Wails shows when the WebView2 runtime is missing
// or stops working.
func thaiMessages() *windows.Messages {
	return &windows.Messages{
		InstallationRequired: "โปรแกรมนี้ต้องใช้ Microsoft WebView2 ซึ่งยังไม่มีในเครื่อง กด OK เพื่อดาวน์โหลดและติดตั้งจาก Microsoft การติดตั้งไม่แสดงหน้าต่าง กรุณารอสักครู่",
		UpdateRequired:       "Microsoft WebView2 ในเครื่องเก่าเกินไป กด OK เพื่อดาวน์โหลดและติดตั้งรุ่นใหม่จาก Microsoft การติดตั้งไม่แสดงหน้าต่าง กรุณารอสักครู่",
		MissingRequirements:  appTitle + " ยังขาดส่วนประกอบ",
		Webview2NotInstalled: "ยังไม่ได้ติดตั้ง Microsoft WebView2",
		Error:                appTitle + " เปิดไม่ได้",
		FailedToInstall:      "ติดตั้ง Microsoft WebView2 ไม่สำเร็จ กรุณาตรวจอินเทอร์เน็ตแล้วเปิดโปรแกรมใหม่",
		DownloadPage:         "โปรแกรมนี้ต้องใช้ Microsoft WebView2 กด OK เพื่อเปิดหน้าดาวน์โหลด รุ่นต่ำสุดที่ใช้ได้คือ ",
		PressOKToInstall:     " กด OK เพื่อติดตั้ง",
		ContactAdmin:         "โปรแกรมนี้ต้องใช้ Microsoft WebView2 กรุณาติดตั้งจากเว็บไซต์ของ Microsoft แล้วเปิดโปรแกรมใหม่",
		InvalidFixedWebview2: "Microsoft WebView2 ที่กำหนดไว้ใช้งานไม่ได้",
		WebView2ProcessCrash: "ส่วนแสดงผลหยุดทำงาน กรุณาปิดแล้วเปิดโปรแกรมใหม่ ดวงที่บันทึกไว้ยังอยู่ครบ",
	}
}

// window is the desktop of the running app.
type window struct {
	ctx   context.Context
	ready chan struct{} // closed when ctx is set; the page can call Go before that
}

func newWindow() *window { return &window{ready: make(chan struct{})} }

func (w *window) start(ctx context.Context) {
	w.ctx = ctx
	close(w.ready)
	// On a small screen the start size would hang over the edge.
	screens, err := runtime.ScreenGetAll(ctx)
	if err != nil {
		return
	}
	for _, s := range screens {
		if s.IsCurrent && (s.Size.Width <= startWidth || s.Size.Height <= startHeight+40) {
			runtime.WindowMaximise(ctx)
		}
	}
}

// raise brings the window to the front when the app is started a second time.
func (w *window) raise() {
	<-w.ready
	runtime.WindowUnminimise(w.ctx)
	runtime.WindowShow(w.ctx)
}

func (w *window) emit(event string, data any) {
	<-w.ready
	runtime.EventsEmit(w.ctx, event, data)
}

func (w *window) quit() {
	<-w.ready
	runtime.Quit(w.ctx)
}

func (w *window) askSave(folder, name string, filter fileFilter) (string, error) {
	<-w.ready
	if folder == "" {
		folder = documents() // else Windows offers whatever folder was used last
	}
	return runtime.SaveFileDialog(w.ctx, runtime.SaveDialogOptions{
		Title:            "บันทึกไฟล์",
		DefaultDirectory: folder,
		DefaultFilename:  name,
		Filters:          []runtime.FileFilter{{DisplayName: filter.name, Pattern: filter.pattern}},
	})
}

func (w *window) ask(title, text string) (answer, error) {
	<-w.ready
	got, err := runtime.MessageDialog(w.ctx, runtime.MessageDialogOptions{
		Type: runtime.QuestionDialog, Title: title, Message: text, DefaultButton: "Yes",
	})
	switch got {
	case "Yes":
		return yes, err
	case "No":
		return no, err
	}
	return noAnswer, err
}
