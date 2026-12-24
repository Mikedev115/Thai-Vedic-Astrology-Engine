package main

import (
	"cmp"
	"context"
	"crypto/sha256"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"testing"
	"time"

	"aetoxastro/internal/update"
)

func TestVersion(t *testing.T) {
	a, _ := testApp(t)
	if got := a.AppVersion(); got != version.String() || strings.Count(got, ".") != 2 {
		t.Errorf("version %q", got)
	}
}

// github is a server for the whole way of an update. It answers for the hosts of
// GitHub, so the addresses are the real ones.
type github struct {
	tag    string
	name   string // of the file, "" for that of the window
	body   []byte // what is sent, which can differ from what was published
	sum    [32]byte
	size   int
	digest bool
	status int
	asked  []string
	slow   bool
}

func (g *github) publish(tag, program string) {
	g.tag, g.body, g.sum, g.size, g.digest = tag, []byte(program), sha256.Sum256([]byte(program)), len(program), true
}

func (g *github) RoundTrip(r *http.Request) (*http.Response, error) {
	g.asked = append(g.asked, r.URL.String())
	w := httptest.NewRecorder()
	switch {
	case g.status != 0:
		w.WriteHeader(g.status)
	case r.URL.Host == "api.github.com":
		file := map[string]any{"name": cmp.Or(g.name, "AetoxAstro.exe"), "size": g.size, "browser_download_url": "https://github.com/file"}
		if g.digest {
			file["digest"] = fmt.Sprintf("sha256:%x", g.sum)
		}
		json.NewEncoder(w).Encode(map[string]any{"tag_name": g.tag, "body": "มีอะไรใหม่", "assets": []any{file}, "html_url": "https://evil.example/"})
	case r.URL.Host == "github.com":
		http.Redirect(w, r, "https://objects.githubusercontent.com/file", http.StatusFound)
	default:
		w.Write(g.body)
		if g.slow {
			resp := w.Result()
			resp.Body = io.NopCloser(io.MultiReader(resp.Body, silence{r.Context()}))
			return resp, nil
		}
	}
	return w.Result(), nil
}

// silence is the rest of a download that never comes.
type silence struct{ ctx context.Context }

func (s silence) Read([]byte) (int, error) {
	<-s.ctx.Done()
	return 0, s.ctx.Err()
}

// updatable is an app whose program is an ordinary file in a folder with spaces
// and Thai letters.
func updatable(t *testing.T) (*App, *fakeDesktop, *github) {
	t.Helper()
	a, d := testApp(t)
	g := &github{}
	g.publish("v99.0.0", "new program")
	dir := filepath.Join(t.TempDir(), "โปรแกรม ของฉัน")
	os.Mkdir(dir, 0o700)
	a.updates.exe = filepath.Join(dir, "ดูดวง.exe")
	os.WriteFile(a.updates.exe, []byte("old program"), 0o600)
	a.updates.source.Transport = g
	a.updates.start = func(string) error { t.Error("started a program"); return nil }
	return a, d, g
}

func files(t *testing.T, a *App) string {
	t.Helper()
	var out []string
	dir := filepath.Dir(a.updates.exe)
	entries, _ := os.ReadDir(dir)
	for _, e := range entries {
		data, _ := os.ReadFile(filepath.Join(dir, e.Name()))
		name := e.Name()
		if strings.HasSuffix(name, ".tmp") {
			name = "download"
		}
		out = append(out, name+"="+string(data))
	}
	return strings.Join(out, " ")
}

const untouched = "ดูดวง.exe=old program"

func TestUpdate(t *testing.T) {
	a, d, _ := updatable(t)
	settings := `{"exportFolder":"x"}`
	os.MkdirAll(a.dir, 0o700)
	os.WriteFile(a.settingsPath(), []byte(settings), 0o600)

	wantError(t, "download first", a.DownloadUpdate(), "กรุณาตรวจหารุ่นใหม่ก่อน")
	wantError(t, "install first", a.InstallUpdate(), "ยังไม่ได้ดาวน์โหลด")
	info, err := a.CheckUpdate()
	if err != nil || info != (UpdateInfo{Current: version.String(), Version: "99.0.0", Notes: "มีอะไรใหม่", Size: 11}) {
		t.Fatalf("%+v, %v", info, err)
	}
	if got := files(t, a); got != untouched {
		t.Errorf("after the check: %s", got)
	}
	if err := a.DownloadUpdate(); err != nil {
		t.Fatal(err)
	}
	if got := files(t, a); got != "download=new program "+untouched {
		t.Errorf("after the download: %s", got)
	}
	if n := len(d.progress); n < 2 || d.progress[0] != 0 || d.progress[n-1] != 1 {
		t.Errorf("progress %v", d.progress)
	}

	a.exporting.Lock()
	wantError(t, "during an export", a.InstallUpdate(), "กำลังส่งออกไฟล์อยู่")
	a.exporting.Unlock()
	if d.quits != 0 {
		t.Error("closed during an export")
	}

	var started string
	a.updates.start = func(exe string) error { started = exe; return nil }
	if err := a.InstallUpdate(); err != nil {
		t.Fatal(err)
	}
	if got := files(t, a); got != "ดูดวง.exe=new program ดูดวง.exe.old=old program" || started != a.updates.exe || d.quits != 1 {
		t.Errorf("%s, started %q, closed %d times", got, started, d.quits)
	}
	if data, _ := os.ReadFile(a.settingsPath()); string(data) != settings {
		t.Errorf("settings: %s", data)
	}
	a.sweepUpdate()
	if got := files(t, a); got != "ดูดวง.exe=new program" {
		t.Errorf("after the next start: %s", got)
	}
}

func TestUpdateFails(t *testing.T) {
	a, d, g := updatable(t)
	check := func() {
		t.Helper()
		if info, err := a.CheckUpdate(); err != nil || info.Version == "" {
			t.Fatalf("%+v, %v", info, err)
		}
	}
	check()
	g.body = []byte("bad program")
	wantError(t, "changed file", a.DownloadUpdate(), "ไม่ตรงกับต้นฉบับ")
	if got := files(t, a); got != untouched {
		t.Errorf("after a changed file: %s", got)
	}
	g.publish("v99.0.1", "new program")
	check()
	a.updates.start = func(string) error { return errors.New("x") }
	if err := a.DownloadUpdate(); err != nil {
		t.Fatal(err)
	}
	wantError(t, "does not start", a.InstallUpdate(), "กลับมาใช้รุ่นเดิม")
	if got := files(t, a); got != "download=new program "+untouched || d.quits != 0 {
		t.Errorf("after a failed start: %s", got)
	}
	asked := len(g.asked)
	if err := a.DownloadUpdate(); err != nil || len(g.asked) != asked {
		t.Errorf("downloaded the same file twice, %v", err)
	}
	os.WriteFile(a.updates.ready.path, []byte("changed"), 0o600)
	wantError(t, "changed on the disk", a.InstallUpdate(), "ไม่ตรงกับต้นฉบับ")
	if got := files(t, a); got != untouched {
		t.Errorf("after a change on the disk: %s", got)
	}

	// What was downloaded and not installed goes when the program closes.
	if err := a.DownloadUpdate(); err != nil {
		t.Fatal(err)
	}
	a.shutdown()
	if got := files(t, a); got != untouched {
		t.Errorf("after closing: %s", got)
	}
	a.updates.work.Unlock() // for the shutdown of the cleanup
	if text := logText(t, a); strings.Contains(text, "http") || !strings.Contains(text, "InstallUpdate: ") {
		t.Errorf("log: %s", text)
	}
}

func TestCancelUpdate(t *testing.T) {
	a, d, g := updatable(t)
	a.CancelUpdate() // nothing runs: no harm
	g.slow = true
	g.size++ // one more byte that never comes
	if _, err := a.CheckUpdate(); err != nil {
		t.Fatal(err)
	}
	d.onProgress = a.CancelUpdate
	if err := a.DownloadUpdate(); err == nil || err.Error() != msgCanceled {
		t.Errorf("err = %v", err)
	}
	if got := files(t, a); got != untouched {
		t.Errorf("left: %s", got)
	}
	d.onProgress = sync.OnceFunc(func() { go a.shutdown() }) // closing the window cancels it too
	if err := a.DownloadUpdate(); err == nil {
		t.Error("downloaded while closing")
	}
	time.Sleep(100 * time.Millisecond)
	if got := files(t, a); got != untouched {
		t.Errorf("left after closing: %s", got)
	}
	a.updates.work.Unlock()
}

func TestManualUpdate(t *testing.T) {
	a, d, g := updatable(t)
	g.digest = false
	info, err := a.CheckUpdate()
	if err != nil || info.Version != "99.0.0" || info.Size != 0 || !strings.Contains(info.Manual, "หน้าเว็บ") {
		t.Errorf("no digest: %+v, %v", info, err)
	}
	wantError(t, "nothing to download", a.DownloadUpdate(), "กรุณาตรวจหารุ่นใหม่ก่อน")
	g.digest = true
	a.updates.exe = filepath.Join(t.TempDir(), "gone", "x.exe")
	if info, err := a.CheckUpdate(); err != nil || !strings.Contains(info.Manual, "ไม่ให้เขียนไฟล์") {
		t.Errorf("closed folder: %+v, %v", info, err)
	}
	if err := a.OpenDownloadPage(); err != nil || len(d.opened) != 1 || d.opened[0] != update.Page {
		t.Errorf("opened %v, %v", d.opened, err)
	}
	g.publish("v0.0.1", "x")
	if info, err := a.CheckUpdate(); err != nil || info != (UpdateInfo{Current: version.String()}) {
		t.Errorf("older release: %+v, %v", info, err)
	}
	for status, want := range map[int]string{403: "จำกัด", 429: "จำกัด", 404: "ยังไม่มีรุ่น", 500: "ใช้ไม่ได้"} {
		g.status = status
		_, err := a.CheckUpdate()
		wantError(t, strconv.Itoa(status), err, want)
	}
}

func TestKnownUpdate(t *testing.T) {
	a, _, g := updatable(t)
	want := func(what, found string, asked int) {
		t.Helper()
		if got := a.KnownUpdate(); got != found || len(g.asked) != asked {
			t.Errorf("%s: %q after %d questions, want %q after %d", what, got, len(g.asked), found, asked)
		}
	}
	passed := func(d time.Duration) {
		n := update.ReadNote(a.notePath())
		n.Checked = n.Checked.Add(-d)
		a.keepNote(n)
	}
	want("first start", "99.0.0", 1)
	want("second start", "99.0.0", 1)
	passed(25 * time.Hour)
	g.status = 500
	want("GitHub is down", "99.0.0", 2)
	want("a failure counts too", "99.0.0", 2)
	if text := logText(t, a); !strings.Contains(text, "KnownUpdate: ") {
		t.Errorf("log: %s", text)
	}
	passed(25 * time.Hour)
	g.status = 0
	g.publish("v0.0.1", "x")
	want("the release was taken back", "", 3)
	want("and stays away", "", 3)
	os.WriteFile(a.notePath(), []byte("{"), 0o600)
	want("damaged note", "", 4)
}
