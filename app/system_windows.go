//go:build !cli

package main

import (
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"syscall"

	"github.com/wailsapp/wails/v2/pkg/options"
	"golang.org/x/sys/windows"
	"golang.org/x/sys/windows/registry"
)

// noProgram is ERROR_NO_ASSOCIATION: no program opens this type of file.
const noProgram = syscall.Errno(1155)

func (w *window) open(path string) error {
	verb, _ := syscall.UTF16PtrFromString("open")
	file, err := syscall.UTF16PtrFromString(path)
	if err != nil {
		return err
	}
	err = windows.ShellExecute(0, verb, file, nil, nil, windows.SW_SHOWNORMAL)
	if errors.Is(err, noProgram) {
		return say("ไม่มีโปรแกรมในเครื่องที่เปิดไฟล์ชนิดนี้ได้")
	}
	return err
}

func (w *window) reveal(path string) error {
	explorer := "explorer.exe"
	if dir, err := windows.GetSystemWindowsDirectory(); err == nil {
		explorer = filepath.Join(dir, explorer)
	}
	cmd := exec.Command(explorer)
	// Explorer reads its own quoting. A file name cannot hold a quote.
	cmd.SysProcAttr = &syscall.SysProcAttr{CmdLine: `explorer.exe /select,"` + path + `"`}
	if err := cmd.Start(); err != nil {
		return err
	}
	go cmd.Wait() // it returns 1 even when it worked
	return nil
}

// documents is the folder offered for the first export, or "".
func documents() string {
	dir, err := windows.KnownFolderPath(windows.FOLDERID_Documents, windows.KF_FLAG_DEFAULT)
	if err != nil {
		return ""
	}
	if info, err := os.Stat(dir); err != nil || !info.IsDir() {
		return ""
	}
	return dir
}

// background is the colour of the window before the page is drawn, so that a
// dark desktop gets no white flash.
func background() *options.RGBA {
	key, err := registry.OpenKey(registry.CURRENT_USER, `SOFTWARE\Microsoft\Windows\CurrentVersion\Themes\Personalize`, registry.QUERY_VALUE)
	if err == nil {
		defer key.Close()
		if light, _, err := key.GetIntegerValue("AppsUseLightTheme"); err == nil && light == 0 {
			return options.NewRGB(0, 0, 0)
		}
	}
	return options.NewRGB(255, 255, 255)
}
