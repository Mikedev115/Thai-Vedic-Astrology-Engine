//go:build !windows

package store

import "os"

// The app is for Windows. This file only keeps the package buildable elsewhere.

func moveNew(from, to string) error {
	if err := os.Link(from, to); err != nil {
		return err
	}
	return os.Remove(from)
}
