//go:build !windows

package export

import (
	"errors"
	"os"
	"os/exec"
	"syscall"
)

// The app is for Windows. This file only keeps the package buildable elsewhere.

func diskErrorKind(err error) Kind {
	if errors.Is(err, syscall.ENOSPC) {
		return DiskFull
	}
	return ""
}

func canReplace(string) error { return nil }

func heldOpen(string) bool { return false }

func lockFile(path string) (release func(), err error) {
	f, err := os.OpenFile(path, os.O_CREATE|os.O_EXCL|os.O_RDWR, 0o600)
	if err != nil {
		return nil, err
	}
	return func() {
		f.Close()
		os.Remove(path)
	}, nil
}

func findBrowsers() []string {
	var out []string
	for _, name := range []string{"microsoft-edge", "google-chrome", "chromium"} {
		if path, err := exec.LookPath(name); err == nil {
			out = append(out, path)
		}
	}
	return out
}

func runGroup(cmd *exec.Cmd) error { return cmd.Run() }
