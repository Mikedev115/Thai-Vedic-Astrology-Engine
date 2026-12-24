//go:build cli

// Command astro is Astro for the command line, built with
//
//	go build -tags cli -o build/bin/astro.exe .
//
// It is a program of its own because Windows gives a program with a window no
// console: the shell would not wait for it, and its answers would get lost.
package main

import (
	"context"
	"os"
	"os/exec"
	"os/signal"
	"time"

	"golang.org/x/sys/windows"

	"aetoxastro/internal/update"
)

func main() { os.Exit(runCommandLine()) }

func runCommandLine() int {
	app := newApp(dataFolder(), &terminal{w: os.Stderr, shown: isConsole(os.Stderr)})
	defer app.shutdown()
	app.updates.source.Asset = update.CommandLine
	app.updates.note = "update-cli.json" // the window has a version of its own
	app.updates.start = tryUpdated

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt)
	defer stop()
	context.AfterFunc(ctx, func() {
		stop() // a second Ctrl+C ends the program at once
		app.stop()
	})
	c := &cli{app: app, in: os.Stdin, out: os.Stdout, err: os.Stderr, asks: isConsole(os.Stdin), now: time.Now}
	return c.run(os.Args[1:])
}

func isConsole(f *os.File) bool {
	var mode uint32
	return windows.GetConsoleMode(windows.Handle(f.Fd()), &mode) == nil
}

// tryUpdated finds out whether the version that has replaced this one runs.
func tryUpdated(exe string) error {
	ctx, cancel := context.WithTimeout(context.Background(), updateLimit)
	defer cancel()
	return exec.CommandContext(ctx, exe, "version").Run()
}
