package main

import (
	"bytes"
	"encoding/json"
	"flag"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"
	"time"

	"aetoxastro/internal/export"
	"aetoxastro/internal/model"
	"aetoxastro/internal/update"
)

const somchaiText = "สมชาย กล้าทดสอบ 10/3/2531 06:30 @เลิงนกทา"

// console runs command lines on an app with a folder of its own.
type console struct {
	*cli
	t        *testing.T
	out, err *bytes.Buffer
}

func testConsole(t *testing.T) *console {
	t.Helper()
	a, _ := testApp(t)
	c := &console{t: t, out: &bytes.Buffer{}, err: &bytes.Buffer{}}
	c.cli = &cli{app: a, in: strings.NewReader(""), out: c.out, err: c.err, now: func() time.Time { return morning }}
	return c
}

// ok runs a command that has to work and returns its answer.
func (c *console) ok(args ...string) string {
	c.t.Helper()
	c.out.Reset()
	c.err.Reset()
	if code := c.run(args); code != exitOK || c.err.Len() > 0 {
		c.t.Fatalf("%q: exit %d, %s", args, code, c.err)
	}
	return c.out.String()
}

// fails runs a command that has to end with code and say want, and nothing on out.
func (c *console) fails(code int, want string, args ...string) {
	c.t.Helper()
	c.out.Reset()
	c.err.Reset()
	if got := c.run(args); got != code || !strings.Contains(c.err.String(), want) || c.out.Len() > 0 {
		c.t.Errorf("%q: exit %d, want %d with %q\nout: %s\nerr: %s", args, got, code, want, c.out, c.err)
	}
}

func fromJSON[T any](t *testing.T, text string) (v T) {
	t.Helper()
	if err := json.Unmarshal([]byte(text), &v); err != nil {
		t.Fatalf("%v in %.200s", err, text)
	}
	return v
}

func TestParseBirth(t *testing.T) {
	for _, x := range []struct {
		text string
		ce   bool
		want model.BirthData
	}{
		{somchaiText, false, model.BirthData{Name: "สมชาย กล้าทดสอบ", Year: 1988, Month: 3, Day: 10, Hour: 6, Minute: 30, Place: "เลิงนกทา", Timezone: thaiZone}},
		{"2531-03-10T06.30 น. @ เลิงนกทา", false, model.BirthData{Year: 1988, Month: 3, Day: 10, Hour: 6, Minute: 30, Place: "เลิงนกทา", Timezone: thaiZone}},
		{"๑๐/๓/๒๕๓๑ ๐๖:๓๐ @เลิงนกทา", false, model.BirthData{Year: 1988, Month: 3, Day: 10, Hour: 6, Minute: 30, Place: "เลิงนกทา", Timezone: thaiZone}},
		{"1988-03-10 06:30 @เลิงนกทา", true, model.BirthData{Year: 1988, Month: 3, Day: 10, Hour: 6, Minute: 30, Place: "เลิงนกทา", Timezone: thaiZone}},
		// 1988 is no Buddhist year the program can calculate.
		{"1988-03-10 06:30 @เลิงนกทา", false, model.BirthData{Year: 1988, Month: 3, Day: 10, Hour: 6, Minute: 30, Place: "เลิงนกทา", Timezone: thaiZone}},
		// 2200 is both; the screen counts in พ.ศ.
		{"2200-03-10 06:30 @เลิงนกทา", false, model.BirthData{Year: 1657, Month: 3, Day: 10, Hour: 6, Minute: 30, Place: "เลิงนกทา", Timezone: thaiZone}},
		{"2200-03-10 06:30 @เลิงนกทา", true, model.BirthData{Year: 2200, Month: 3, Day: 10, Hour: 6, Minute: 30, Place: "เลิงนกทา", Timezone: thaiZone}},
		{"a@b 1/2/2540 00:05 @New York 40.7,-74,America/New_York", false, model.BirthData{Name: "a@b", Year: 1997, Month: 2, Day: 1, Minute: 5, Lat: 40.7, Lon: -74, Place: "New York", Timezone: "America/New_York"}},
		{"1/2/2540 00:05 @-6.2,106.8,Asia/Jakarta", false, model.BirthData{Year: 1997, Month: 2, Day: 1, Minute: 5, Lat: -6.2, Lon: 106.8, Timezone: "Asia/Jakarta"}},
	} {
		got, err := parseBirth(x.text, x.ce)
		if x.want.Lat == 0 { // from the list of places
			if got.Lat < 16 || got.Lat > 17 {
				t.Errorf("%s: latitude %v", x.text, got.Lat)
			}
			got.Lat, got.Lon = 0, 0
		}
		if err != nil || got != x.want {
			t.Errorf("%s: %+v, %v", x.text, got, err)
		}
	}
	for _, text := range []string{
		"", "@", "10/3/2531 @ตาก", "10/3/2531 06:30", "10/3/31 06:30 @ตาก", "10/3/2531 25:30 @ตาก", "10/3/2531 6:3 @ตาก",
		"10/3/2531 06:30 @", "10/3/2531 06:30 @ไม่มีที่นี่", "10/3/2531 06:30 @เฉลิมพระเกียรติ", "10/3/2531 06:30 @16.2,104.5",
	} {
		if got, err := parseBirth(text, false); err == nil || !thai(strings.ReplaceAll(err.Error(), "\n", " ")) {
			t.Errorf("%q: %+v, %v", text, got, err)
		}
	}
}

func TestParseWhen(t *testing.T) {
	const london, beirut = "Europe/London", "Asia/Beirut" // Beirut moves its clocks at midnight
	for _, x := range []struct {
		text, zone string
		whole      dayTime
		want       string
	}{
		{"now", thaiZone, dayStart, "2026-12-24T02:30:00Z"},
		{"25/12/2569 14:30", thaiZone, dayStart, "2026-12-25T07:30:00Z"},
		{"2569-7-1 14.30", london, dayStart, "2026-07-01T13:30:00Z"},
		{"2569-12-25", thaiZone, dayStart, "2026-12-24T17:00:00Z"},
		{"2569-12-25", thaiZone, dayEnd, "2026-12-25T16:59:00Z"},
		{"2026-12-25T07:30:00Z", london, dayStart, "2026-12-25T07:30:00Z"},
		{"2026-12-25T07:30:00+07:00", london, dayStart, "2026-12-25T00:30:00Z"},
		{"2564-03-28", beirut, dayStart, "2021-03-27T22:00:00Z"}, // 01:00, the first minute of that day
	} {
		got, err := parseWhen(x.text, x.zone, false, morning, x.whole)
		if err != nil || got.Format(time.RFC3339) != x.want {
			t.Errorf("%s in %s: %v, %v, want %s", x.text, x.zone, got, err, x.want)
		}
	}
	for _, text := range []string{"", "tomorrow", "31/2/2569", "2569-12-25 24:00", "2569-12-25 14"} {
		if got, err := parseWhen(text, thaiZone, false, morning, dayStart); err == nil {
			t.Errorf("%q: %v", text, got)
		}
	}
}

func TestAddSpan(t *testing.T) {
	from := time.Date(2027, 1, 31, 0, 0, 0, 0, time.UTC)
	for span, want := range map[string]string{"1m": "2027-02-28", "13m": "2028-02-29", "1y": "2028-01-31", "30d": "2027-03-02"} {
		if got, err := addSpan(from, span); err != nil || got.Format(time.DateOnly) != want {
			t.Errorf("%s: %v, %v, want %s", span, got, err, want)
		}
	}
	for _, span := range []string{"", "1", "y", "-1y", "1w"} {
		if _, err := addSpan(from, span); err == nil {
			t.Errorf("%q is a span", span)
		}
	}
}

func TestParseBodies(t *testing.T) {
	got, err := parseBodies("8, เสาร์,mars,๑")
	if want := []model.Body{model.Sun, model.Mars, model.Saturn, model.Rahu}; err != nil || !slices.Equal(got, want) {
		t.Errorf("%v, %v", got, err)
	}
	if got, _ := parseBodies(""); len(got) != 9 || slices.Contains(got, model.Moon) {
		t.Errorf("without a choice: %v", got)
	}
	if got, _ := parseBodies("all"); len(got) != 10 {
		t.Errorf("all: %v", got)
	}
}

func TestParseFlags(t *testing.T) {
	f := flag.NewFlagSet("", flag.ContinueOnError)
	name, yes := f.String("name", "", ""), f.Bool("yes", false, "")
	rest, err := parseFlags(f, []string{"a", "--name", "x", "b", "--yes", "--", "--c"})
	if err != nil || *name != "x" || !*yes || !slices.Equal(rest, []string{"a", "b", "--c"}) {
		t.Errorf("%v %q %v %v", rest, *name, *yes, err)
	}
}

// TestHelp runs the help of every command, which also finds a wrong setup.
func TestHelp(t *testing.T) {
	c := testConsole(t)
	all := c.ok("help")
	if c.ok() != all || c.ok("--help") != all {
		t.Error("the help differs")
	}
	for _, cmd := range commands {
		if !strings.Contains(all, "  "+cmd.name) {
			t.Errorf("the help has no %s", cmd.name)
		}
		words := strings.Fields(cmd.name)
		text := c.ok(append([]string{"help"}, words...)...)
		if !strings.Contains(text, cmd.short) || c.ok(append(words, "-h")...) != text {
			t.Errorf("help of %s: %s", cmd.name, text)
		}
	}
}

func TestCommandPeople(t *testing.T) {
	c := testConsole(t)
	if got := c.ok("people", "--json"); strings.TrimSpace(got) != "[]" {
		t.Errorf("an empty library: %s", got)
	}
	added := fromJSON[model.BirthData](t, c.ok("people", "add", somchaiText, "--json"))
	if added.ID == 0 || added.Year != 1988 || added.Place != "เลิงนกทา" {
		t.Errorf("added %+v", added)
	}
	c.ok("people", "add", "สมชาย 1/1/2540 10:00 @ปัว น่าน")
	c.ok("people", "add", "สมหญิง 1/1/2540 10:00 @เลิงนกทา")

	// By number, exact name, part of a name. A place is no name.
	for who, want := range map[string]string{"1": "สมชาย กล้าทดสอบ", "สมชาย": "สมชาย", "กล้า": "สมชาย กล้าทดสอบ"} {
		if got := fromJSON[model.BirthData](t, c.ok("people", "show", who, "--json")); got.Name != want {
			t.Errorf("%s is %s", who, got.Name)
		}
	}
	c.fails(exitFailed, "หลายดวง", "natal", "สม")
	c.fails(exitFailed, "ไม่พบ", "natal", "เลิงนกทา")
	c.fails(exitFailed, "ไม่พบ", "natal", "99")

	edited := fromJSON[model.BirthData](t, c.ok("people", "edit", "1", "--time", "07:15", "--json"))
	if want := with(added, func(b *model.BirthData) { b.Hour, b.Minute = 7, 15 }); edited != want {
		t.Errorf("edited %+v", edited)
	}
	c.fails(exitUsage, "ไม่มีอะไรเปลี่ยน", "people", "edit", "1")
	c.fails(exitUsage, "ตัวเลข", "people", "delete", "สมชาย", "--yes")

	// Nobody is there to ask, then somebody says no, then yes.
	c.fails(exitUsage, "--yes", "people", "delete", "2")
	c.asks, c.in = true, strings.NewReader("\n")
	c.fails(exitFailed, msgCanceled, "people", "delete", "2")
	c.in = strings.NewReader("y\n")
	if code := c.run([]string{"people", "delete", "2"}); code != exitOK {
		t.Errorf("delete: %d %s", code, c.err)
	}
	if got := fromJSON[[]model.BirthData](t, c.ok("people", "--json")); len(got) != 2 {
		t.Errorf("left: %+v", got)
	}
	c.ok("people", "status")
	c.fails(exitFailed, "ไม่ได้เสียหาย", "people", "reset", "--yes")
}

// TestCommandReports makes every report in every format that needs no browser,
// the JSON being the same as from the window.
func TestCommandReports(t *testing.T) {
	c := testConsole(t)
	const other = "สมหญิง 25/7/2535 08:20 @เมืองเชียงใหม่"
	for _, x := range []struct{ report, args []string }{
		{[]string{"natal"}, []string{"natal", somchaiText}},
		{[]string{"compatibility"}, []string{"compare", somchaiText, other}},
		{[]string{"transit"}, []string{"transit", somchaiText, "--at", "25/12/2569 10:00"}},
		{[]string{"scan"}, []string{"scan", somchaiText, "--span", "1m", "--bodies", "Sun,Mercury"}},
	} {
		text := c.ok(x.args...)
		if !strings.Contains(text, "สมชาย กล้าทดสอบ") || strings.Contains(text, "<") || strings.Contains(text, "|") {
			t.Errorf("%s as text: %.300s", x.report, text)
		}
		if got := c.ok(append(x.args, "--format", "md")...); !strings.HasPrefix(got, "# ") {
			t.Errorf("%s as Markdown: %.100s", x.report, got)
		}
		got := fromJSON[export.FileHeader](t, c.ok(append(x.args, "--json")...))
		if got.Report != x.report[0] {
			t.Errorf("%s: %+v", x.report, got)
		}
	}
	if got := c.ok("scan", somchaiText, "--span", "1m", "--format", "ics"); !strings.HasPrefix(got, "BEGIN:VCALENDAR") {
		t.Errorf("calendar: %.100s", got)
	}

	short := c.ok("natal", somchaiText, "--sections", "PlanetTable", "--columns", "d1")
	if !strings.Contains(short, "ราศี") || strings.Contains(short, "มหาทศา") || strings.Contains(short, "นักษัตร") {
		t.Errorf("one section: %s", short)
	}
	c.fails(exitUsage, "planetTable", "natal", somchaiText, "--sections", "planets")
	c.fails(exitUsage, "--out", "natal", somchaiText, "--format", "pdf")
	c.fails(exitUsage, "scan", "natal", somchaiText, "--format", "ics")
	c.fails(exitUsage, "ชนิดไฟล์", "natal", somchaiText, "--out", "x.docx")
	c.fails(exitUsage, "--json", "natal", somchaiText, "--json", "--format", "md")
	c.fails(exitFailed, "หลังวันเริ่มต้น", "scan", somchaiText, "--from", "1/1/2570", "--to", "1/1/2569")
	c.fails(exitUsage, "--span", "scan", somchaiText, "--to", "1/1/2580", "--span", "1y")
}

func TestCommandFiles(t *testing.T) {
	c := testConsole(t)
	dir := t.TempDir()
	path := filepath.Join(dir, "ดวง.md")
	c.ok("natal", somchaiText, "--out", path)
	first, err := os.ReadFile(path)
	if err != nil || !bytes.HasPrefix(first, []byte("# ")) {
		t.Fatalf("%v %.50s", err, first)
	}
	c.fails(exitFailed, "--force", "natal", somchaiText, "--out", path, "--format", "txt")
	if now, _ := os.ReadFile(path); !bytes.Equal(now, first) {
		t.Error("the file was changed")
	}
	c.ok("natal", somchaiText, "--out", path, "--format", "txt", "--force")
	if now, _ := os.ReadFile(path); bytes.HasPrefix(now, []byte("# ")) || len(now) == 0 {
		t.Error("the file was not replaced")
	}
	c.ok("natal", somchaiText, "--out", dir, "--json")
	if _, err := os.Stat(filepath.Join(dir, "ดวงกำเนิด สมชาย กล้าทดสอบ.json")); err != nil {
		t.Error(err)
	}
	// The window goes on offering its own folder.
	if got := c.app.exportFolder(); got != "" {
		t.Errorf("the window now offers %s", got)
	}
}

func TestCommandSky(t *testing.T) {
	c := testConsole(t)
	sky := fromJSON[struct {
		Moment     time.Time
		Placements []model.Placement
		Paces      map[model.Body]model.Pace
	}](t, c.ok("sky", "--json"))
	want, err := c.app.SkyAt(morning)
	if err != nil || !sky.Moment.Equal(morning) || len(sky.Paces) != 10 || sky.Placements[0].Longitude != want.Placements[0].Longitude {
		t.Errorf("sky %+v, %v", sky, err)
	}
	c.ok("sky", "--at", "25/12/2569")

	events := fromJSON[struct {
		From, To time.Time
		Events   []model.TransitEvent
	}](t, c.ok("sky", "events", "--json"))
	if len(events.Events) == 0 || events.From.Format(time.RFC3339) != "2026-12-23T17:00:00Z" || events.To.Format(time.RFC3339) != "2027-12-24T16:59:00Z" {
		t.Errorf("a year from today: %v to %v, %d events", events.From, events.To, len(events.Events))
	}
	if got := strings.Count(c.ok("sky", "events"), "\n"); got != len(events.Events)+4 {
		t.Errorf("%d lines for %d events", got, len(events.Events))
	}

	pace := fromJSON[[]struct{ Paces map[string]string }](t, c.ok("sky", "pace", "--days", "3", "--json"))
	path := fromJSON[[]struct {
		Time       time.Time
		Longitudes map[string]float64
	}](t, c.ok("sky", "path", "--step", "60", "--count", "2", "--json"))
	if len(pace) != 3 || len(pace[0].Paces) != 10 || len(path) != 2 || len(path[1].Longitudes) != 10 || !path[1].Time.Equal(morning.Add(time.Hour)) {
		t.Errorf("%+v %+v", pace, path)
	}
	c.ok("sky", "pace")
	c.ok("sky", "path")
	c.fails(exitUsage, "1000", "sky", "path", "--count", "1001")
	c.fails(exitUsage, "10080", "sky", "path", "--step", "0")
	c.fails(exitFailed, "เขตเวลา", "sky", "--zone", "Mars/Base")
}

func TestOtherCommands(t *testing.T) {
	c := testConsole(t)
	for _, x := range []struct {
		want string
		args []string
	}{
		{version.String(), []string{"version"}},
		{version.String(), []string{"--version"}},
		{"น่าน", []string{"places", "ปัว"}},
		{"เลิงนกทา", []string{"places"}},
		{"UTC+06:42:04", []string{"zone", thaiZone}},
		{"พิจิก", []string{"names"}},
		{"กาลกิณี", []string{"taksa", somchaiText}},
		{`"lifePeriods"`, []string{"taksa", somchaiText, "--json"}},
		{"พยัญชนะตัวแรก", []string{"name", "สมชาย", somchaiText}},
	} {
		if got := c.ok(x.args...); !strings.Contains(got, x.want) {
			t.Errorf("%q has no %s: %.300s", x.args, x.want, got)
		}
	}
	c.fails(exitUsage, "ไม่มีคำสั่ง", "nothing")
	c.fails(exitUsage, "ไม่มีคำสั่ง", "help", "nothing")
	c.fails(exitUsage, "ไม่มี --wrong", "natal", "1", "--wrong")
	c.fails(exitUsage, "ต้องใส่ค่าหลัง --out", "natal", "1", "--out")
	c.fails(exitUsage, "astro natal <ดวง>", "natal")
	c.fails(exitUsage, "คำค้น", "places", "--online")
	c.fails(exitFailed, "โปรแกรมเดิม", "people", "import", filepath.Join(t.TempDir(), "x.db"))
}

func TestCommandUpdate(t *testing.T) {
	a, _, g := updatable(t)
	c := testConsole(t)
	c.app = a
	a.updates.source.Asset, a.updates.note = update.CommandLine, "update-cli.json"

	// A release with the window only has nothing to install.
	if got := fromJSON[UpdateInfo](t, c.ok("update", "--check", "--json")); got.Version != "99.0.0" || got.Manual == "" {
		t.Errorf("without astro.exe: %+v", got)
	}
	g.name = update.CommandLine
	c.ok("update", "--check")
	if got := files(t, a); got != "ดูดวง.exe=old program" {
		t.Errorf("a check has changed %s", got)
	}
	started := 0
	a.updates.start = func(string) error { started++; return nil }
	c.ok("update", "--yes")
	if got := files(t, a); got != "ดูดวง.exe=new program ดูดวง.exe.old=old program" || started != 1 {
		t.Errorf("%s, started %d times", got, started)
	}
	if _, err := os.Stat(filepath.Join(a.dir, "update.json")); err == nil {
		t.Error("the note of the window was changed")
	}
}

func TestTerminalProgress(t *testing.T) {
	var b bytes.Buffer
	d := &terminal{w: &b, shown: true}
	d.emit("scan:progress", 0.5)
	d.emit("scan:progress", 1.0)
	(&terminal{w: &b}).emit("scan:progress", 0.7)
	if got := b.String(); got != "\r 50% \r      \r" {
		t.Errorf("%q", got)
	}
}
