package engine

import (
	"archive/zip"
	"errors"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
	"time"
)

// zoneNames lists every timezone of the Go installation, which are the ones the
// app embeds.
func zoneNames(t *testing.T) []string {
	t.Helper()
	z, err := zip.OpenReader(filepath.Join(runtime.GOROOT(), "lib", "time", "zoneinfo.zip"))
	if err != nil {
		t.Skip("no Go installation to read the names from: ", err)
	}
	defer z.Close()
	var names []string
	for _, f := range z.File {
		if !strings.HasSuffix(f.Name, "/") {
			names = append(names, f.Name)
		}
	}
	if len(names) < 400 {
		t.Fatalf("only %d timezones", len(names))
	}
	return names
}

// Every list must give the offset the engine uses, at any moment.
func TestOffsetsMatchEveryZone(t *testing.T) {
	first := time.Date(MinYear-1, 12, 31, 0, 0, 0, 0, time.UTC).Unix()
	last := time.Date(MaxYear+1, 1, 1, 0, 0, 0, 0, time.UTC).Unix()
	const step = 5*86400 + 7*3600 + 11*60 // so that the time of day moves too
	for i, name := range zoneNames(t) {
		t.Run(name, func(t *testing.T) {
			t.Parallel()
			loc, err := time.LoadLocation(name)
			if err != nil {
				t.Fatal(err)
			}
			list, err := Offsets(name)
			if err != nil || len(list) == 0 || list[0].From.Unix() != first {
				t.Fatalf("%d offsets, %v", len(list), err)
			}
			check := func(at int64, want int) {
				if _, got := time.Unix(at, 0).In(loc).Zone(); got != want {
					t.Fatalf("%s: the list says %d, the engine uses %d", time.Unix(at, 0).UTC(), want, got)
				}
			}
			next := first + int64(i%50)*3600
			for k, o := range list {
				from, until := o.From.Unix(), last
				if k+1 < len(list) {
					until = list[k+1].From.Unix()
				}
				if k > 0 && (o.Seconds == list[k-1].Seconds || !o.From.After(list[k-1].From)) {
					t.Fatalf("%s is not a change", o.From)
				}
				for _, at := range []int64{from, from + 1, from + 60, until - 60, until - 1} {
					if at >= from && at < until {
						check(at, o.Seconds)
					}
				}
				for ; next < until; next += step {
					if next >= from {
						check(next, o.Seconds)
					}
				}
			}
		})
	}
}

// ZoneBounds stands still on the last day of a leap year.
func TestOffsetsGoOnAfterLeapYears(t *testing.T) {
	for name, want := range map[string]int{"America/New_York": -14400, "Europe/London": 3600, "Europe/Stockholm": 7200, "America/Havana": -14400, "Asia/Bangkok": 25200} {
		list, err := Offsets(name)
		if err != nil {
			t.Fatal(err)
		}
		for _, year := range []int{2026, 2399, 2400} {
			at, got := time.Date(year, 7, 1, 0, 0, 0, 0, time.UTC), 0
			for _, o := range list {
				if !o.From.After(at) {
					got = o.Seconds
				}
			}
			if got != want {
				t.Errorf("%s in July %d: %d, want %d", name, year, got, want)
			}
		}
	}
	for _, name := range []string{"", "Local", "Mars/Olympus"} {
		if _, err := Offsets(name); !errors.Is(err, ErrTimezone) {
			t.Errorf("%q: %v", name, err)
		}
	}
}
