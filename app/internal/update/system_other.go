//go:build !windows

package update

// The app is for Windows. This file only keeps the package buildable elsewhere.

func canRename(string) error { return nil }

func diskError(err error) error { return err }
