package update

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestVersions(t *testing.T) {
	for _, c := range []struct {
		new, old string
		after    bool
	}{
		{"2.0.1", "2.0.0", true}, {"2.10.0", "2.9.9", true}, {"10.0.0", "9.99.99", true},
		{"2.0.0", "2.0.0", false}, {"1.9.9", "2.0.0", false}, {"2.9.0", "2.10.0", false},
	} {
		a, ok1 := ParseVersion(c.new)
		b, ok2 := ParseVersion(c.old)
		if !ok1 || !ok2 || a.After(b) != c.after || a.String() != c.new {
			t.Errorf("%s after %s: %v", c.new, c.old, a.After(b))
		}
	}
	for _, s := range []string{"", "2", "2.0", "2.0.0.0", "2.0.x", "2.0.0-beta", " 2.0.0", "2.0.0\n", "02.0.0", "-1.0.0", "+2.0.0", "9999999.0.0", "v2.0.0", "๒.0.0"} {
		if v, ok := ParseVersion(s); ok {
			t.Errorf("%q was read as %v", s, v)
		}
	}
	for tag, want := range map[string]bool{"v2.1.0": true, "2.1.0": false, "V2.1.0": false, "vv2.1.0": false, "latest": false} {
		if _, ok := parseTag(tag); ok != want {
			t.Errorf("tag %q: %v", tag, ok)
		}
	}
}

type asset map[string]any

// answer is what GitHub sends for a release.
func answer(tag string, change func(map[string]any), assets ...asset) []byte {
	m := map[string]any{"tag_name": tag, "body": "ใหม่", "draft": false, "prerelease": false, "assets": assets,
		"html_url": "https://evil.example/"}
	if change != nil {
		change(m)
	}
	data, _ := json.Marshal(m)
	return data
}

func program(data []byte) asset {
	return asset{"name": assetName, "size": len(data), "digest": fmt.Sprintf("sha256:%x", sha256.Sum256(data)), "browser_download_url": "https://github.com/x"}
}

func with(a asset, key string, value any) asset {
	out := asset{}
	for k, v := range a {
		out[k] = v
	}
	out[key] = value
	return out
}

func TestParse(t *testing.T) {
	good := program([]byte("program"))
	r, err := parse(answer("v2.1.0", nil, with(good, "name", "AetoxAstro.exe.sha256"), good), assetName)
	if err != nil || r == nil || !r.Installable() || r.Size != 7 || r.sum != sha256.Sum256([]byte("program")) || r.Version != (Version{2, 1, 0}) {
		t.Fatalf("%+v, %v", r, err)
	}
	for name, a := range map[string]asset{
		"other name": with(good, "name", "aetoxastro.exe"), "no digest": with(good, "digest", nil), "empty digest": with(good, "digest", ""),
		"short digest": with(good, "digest", "sha256:abcd"), "other digest": with(good, "digest", "md5:"+strings.Repeat("a", 64)),
		"bad digest": with(good, "digest", "sha256:"+strings.Repeat("z", 64)), "bare digest": with(good, "digest", strings.Repeat("a", 64)),
		"no size": with(good, "size", 0), "negative size": with(good, "size", -1), "huge": with(good, "size", int64(maxFile)+1),
		"no address": with(good, "browser_download_url", ""),
	} {
		r, err := parse(answer("v2.1.0", nil, a), assetName)
		if err != nil || r == nil || r.Installable() || r.Size != 0 {
			t.Errorf("%s: %+v, %v", name, r, err)
		}
	}
	for name, data := range map[string][]byte{
		"draft":      answer("v2.1.0", func(m map[string]any) { m["draft"] = true }, good),
		"prerelease": answer("v2.1.0", func(m map[string]any) { m["prerelease"] = true }, good),
		"no number":  answer("nightly", nil, good), "no tag": []byte(`{}`),
	} {
		if r, err := parse(data, assetName); r != nil || err != nil {
			t.Errorf("%s: %+v, %v", name, r, err)
		}
	}
	for _, data := range []string{"", "<html>", "[]", `{"tag_name":5}`, `{"assets":[{"size":"x"}]}`} {
		if _, err := parse([]byte(data), assetName); !errors.Is(err, ErrService) {
			t.Errorf("%q: %v", data, err)
		}
	}
	r, _ = parse(answer("v2.1.0", func(m map[string]any) { m["body"] = "\r\n## ใหม่\r\n<b>x</b>\x00\x1b[31m\u202e\tก\r\n" }), assetName)
	if r.Notes != "## ใหม่\n<b>x</b>[31m\tก" {
		t.Errorf("notes %q", r.Notes)
	}
	r, _ = parse(answer("v2.1.0", func(m map[string]any) { m["body"] = strings.Repeat("ก", maxNotes*2) }), assetName)
	if n := len([]rune(r.Notes)); n != maxNotes+1 {
		t.Errorf("%d characters of notes", n)
	}
}

// server is a GitHub of our own, with the source that a test build has for it.
func server(t *testing.T, h http.HandlerFunc) (*Source, *httptest.Server) {
	t.Helper()
	srv := httptest.NewTLSServer(h)
	t.Cleanup(srv.Close)
	defer func(api, files string) { apiBase, fileHosts, testCert = api, files, "" }(apiBase, fileHosts)
	apiBase, fileHosts = srv.URL, strings.TrimPrefix(srv.URL, "https://")
	testCert = base64.StdEncoding.EncodeToString(srv.Certificate().Raw)
	return NewSource("2.0.0"), srv
}

func TestLatest(t *testing.T) {
	var asked *http.Request
	s, _ := server(t, func(w http.ResponseWriter, r *http.Request) {
		asked = r
		w.Write(answer("v2.1.0", nil, program([]byte("x"))))
	})
	r, err := s.Latest(t.Context())
	if err != nil || !r.Installable() {
		t.Fatalf("%+v, %v", r, err)
	}
	if asked.URL.String() != "/repos/Mikedev115/Thai-Vedic-Astrology-Engine/releases/latest" || len(asked.Header) != 1 || asked.UserAgent() != "AetoxAstro/2.0.0" {
		t.Errorf("sent %s %v", asked.URL, asked.Header)
	}

	for status, want := range map[int]error{403: ErrBusy, 429: ErrBusy, 404: ErrNoRelease, 500: ErrService, 204: ErrService} {
		s, _ := server(t, func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(status) })
		if _, err := s.Latest(t.Context()); !errors.Is(err, want) {
			t.Errorf("status %d: %v", status, err)
		}
	}
	s, _ = server(t, func(w http.ResponseWriter, _ *http.Request) { w.Write(bytes.Repeat([]byte(" "), maxAnswer+10)) })
	if _, err := s.Latest(t.Context()); !errors.Is(err, ErrService) {
		t.Errorf("endless answer: %v", err)
	}
	s, _ = server(t, func(w http.ResponseWriter, r *http.Request) { <-r.Context().Done() })
	s.limit = 100 * time.Millisecond
	if _, err := s.Latest(t.Context()); !errors.Is(err, ErrTimeout) {
		t.Errorf("silence: %v", err)
	}
	gone, cancel := context.WithCancel(t.Context())
	cancel()
	if _, err := s.Latest(gone); !errors.Is(err, context.Canceled) || errors.Is(err, ErrOffline) {
		t.Errorf("cancelled: %v", err)
	}
	s, srv := server(t, nil)
	srv.Close()
	if _, err := s.Latest(t.Context()); !errors.Is(err, ErrOffline) {
		t.Errorf("no server: %v", err)
	}
}

func TestHosts(t *testing.T) {
	s := NewSource("2.0.0")
	for address, want := range map[string]bool{
		"https://github.com/x": true, "https://GitHub.com/x": true, "https://objects.githubusercontent.com/x?y": true,
		"https://release-assets.githubusercontent.com/": true,
		"http://github.com/x":                           false, "https://github.com.evil.example/": false, "https://evilgithub.com/": false,
		"https://githubusercontent.com/": false, "https://.githubusercontent.com/": false, "https://evilgithubusercontent.com/": false,
		"https://github.com:444/": false, "https://github.com@evil.example/": false, "https://user@github.com/": false,
		"file:///c:/x": false, "https:///x": false, "https://127.0.0.1/": false,
	} {
		req, err := http.NewRequest(http.MethodGet, address, nil)
		if err != nil {
			t.Fatal(err)
		}
		if got := allowed(req.URL, s.fileHosts); got != want {
			t.Errorf("%s: %v", address, got)
		}
	}
	if s.api != "https://api.github.com" || testCert != "" || !strings.HasPrefix(Page, "https://github.com/Mikedev115/") {
		t.Errorf("a release would ask %s", s.api)
	}
}

func empty(t *testing.T, dir string) {
	t.Helper()
	entries, err := os.ReadDir(dir)
	if err != nil || len(entries) != 0 {
		t.Errorf("left behind: %v, %v", entries, err)
	}
}

func release(data []byte, address string) *Release {
	return &Release{Version: Version{2, 1, 0}, Size: int64(len(data)), url: address, sum: sha256.Sum256(data)}
}

func TestDownload(t *testing.T) {
	data := bytes.Repeat([]byte("โปรแกรม"), 200_000)
	s, srv := server(t, func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/file" {
			http.Redirect(w, r, "/real?token=1", http.StatusFound)
			return
		}
		if len(r.Header) != 1 {
			t.Errorf("sent %v", r.Header)
		}
		w.Write(data)
	})
	dir := filepath.Join(t.TempDir(), "โฟลเดอร์ ใหม่")
	os.Mkdir(dir, 0o700)
	r := release(data, srv.URL+"/file")
	var seen []float64
	path, err := s.Download(t.Context(), r, dir, func(p float64) { seen = append(seen, p) })
	if err != nil {
		t.Fatal(err)
	}
	if got, _ := os.ReadFile(path); !bytes.Equal(got, data) || filepath.Dir(path) != dir {
		t.Errorf("%s: %d bytes", path, len(got))
	}
	if len(seen) < 5 || len(seen) > 102 || seen[0] != 0 || seen[len(seen)-1] != 1 {
		t.Errorf("progress %v", seen)
	}
	if err := r.Verify(path); err != nil {
		t.Error(err)
	}
	os.WriteFile(path, append(data[:len(data)-1:len(data)-1], 'x'), 0o600)
	if err := r.Verify(path); !errors.Is(err, ErrDamaged) {
		t.Errorf("changed after the download: %v", err)
	}
}

func TestBadDownload(t *testing.T) {
	data := bytes.Repeat([]byte("x"), 300_000)
	chunked := func(w http.ResponseWriter) { w.(http.Flusher).Flush() } // hides the length
	outside := httptest.NewTLSServer(http.HandlerFunc(func(http.ResponseWriter, *http.Request) { t.Error("asked a foreign host") }))
	defer outside.Close()
	for name, c := range map[string]struct {
		serve http.HandlerFunc
		want  error
	}{
		"changed":       {func(w http.ResponseWriter, _ *http.Request) { w.Write(bytes.Repeat([]byte("y"), len(data))) }, ErrDamaged},
		"short":         {func(w http.ResponseWriter, _ *http.Request) { w.Write(data[1:]) }, ErrDamaged},
		"short chunked": {func(w http.ResponseWriter, _ *http.Request) { chunked(w); w.Write(data[1:]) }, ErrDamaged},
		"long chunked":  {func(w http.ResponseWriter, _ *http.Request) { chunked(w); w.Write(data); w.Write(data) }, ErrDamaged},
		"cut off": {func(w http.ResponseWriter, _ *http.Request) {
			w.Header().Set("Content-Length", fmt.Sprint(len(data)))
			w.Write(data[:1000])
			panic(http.ErrAbortHandler)
		}, ErrOffline},
		"gone":       {func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(404) }, ErrService},
		"stalled":    {func(w http.ResponseWriter, r *http.Request) { w.Write(data[:1000]); chunked(w); <-r.Context().Done() }, ErrTimeout},
		"foreign":    {func(w http.ResponseWriter, r *http.Request) { http.Redirect(w, r, outside.URL, 302) }, ErrRefused},
		"plain http": {func(w http.ResponseWriter, r *http.Request) { http.Redirect(w, r, "http://"+r.Host+"/", 302) }, ErrRefused},
		"in circles": {func(w http.ResponseWriter, r *http.Request) { http.Redirect(w, r, "/", 302) }, ErrRefused},
	} {
		t.Run(name, func(t *testing.T) {
			s, srv := server(t, c.serve)
			s.stall = 300 * time.Millisecond
			dir := t.TempDir()
			path, err := s.Download(t.Context(), release(data, srv.URL), dir, func(float64) {})
			if !errors.Is(err, c.want) || path != "" {
				t.Errorf("%q, %v", path, err)
			}
			empty(t, dir)
		})
	}

	s, _ := server(t, nil)
	if _, err := s.Download(t.Context(), release(data, outside.URL), t.TempDir(), func(float64) {}); !errors.Is(err, ErrRefused) {
		t.Errorf("foreign address: %v", err)
	}
}

func TestCancelDownload(t *testing.T) {
	data := bytes.Repeat([]byte("x"), 300_000)
	s, srv := server(t, func(w http.ResponseWriter, r *http.Request) {
		w.Write(data[:100_000])
		w.(http.Flusher).Flush()
		<-r.Context().Done()
	})
	dir := t.TempDir()
	ctx, cancel := context.WithCancel(t.Context())
	_, err := s.Download(ctx, release(data, srv.URL), dir, func(p float64) {
		if p > 0 {
			cancel()
		}
	})
	if !errors.Is(err, context.Canceled) {
		t.Error(err)
	}
	empty(t, dir)
}

// quietEnd is a download that ends like a whole one when its request is stopped,
// as a connection sometimes does.
type quietEnd struct {
	ctx  context.Context
	data io.Reader
}

func (q quietEnd) RoundTrip(r *http.Request) (*http.Response, error) {
	q.ctx = r.Context()
	return &http.Response{StatusCode: http.StatusOK, ContentLength: -1, Body: io.NopCloser(q), Request: r}, nil
}

func (q quietEnd) Read(p []byte) (int, error) {
	n, err := q.data.Read(p)
	if err == io.EOF {
		<-q.ctx.Done()
	}
	return n, err
}

func TestStoppedDownloadIsNotDamaged(t *testing.T) {
	data := bytes.Repeat([]byte("x"), 300_000)
	for want, stop := range map[error]bool{ErrTimeout: false, context.Canceled: true} {
		s, srv := server(t, nil)
		s.Transport, s.stall = quietEnd{data: bytes.NewReader(data[:100_000])}, 50*time.Millisecond
		if stop {
			s.stall = time.Minute
		}
		dir := t.TempDir()
		ctx, cancel := context.WithCancel(t.Context())
		path, err := s.Download(ctx, release(data, srv.URL), dir, func(p float64) {
			if stop && p > 0 {
				cancel()
			}
		})
		cancel()
		if !errors.Is(err, want) || errors.Is(err, ErrDamaged) || path != "" {
			t.Errorf("%q, %v, want %v", path, err, want)
		}
		empty(t, dir)
	}
}

// installed is a folder with a program and a downloaded one.
func installed(t *testing.T) (exe, fresh string) {
	t.Helper()
	dir := filepath.Join(t.TempDir(), "โปรแกรม ของฉัน")
	os.Mkdir(dir, 0o700)
	exe, fresh = filepath.Join(dir, "ดูดวง ตัวใหม่.exe"), filepath.Join(dir, tempStart+"1"+tempEnd)
	os.WriteFile(exe, []byte("old"), 0o600)
	os.WriteFile(fresh, []byte("new"), 0o600)
	return exe, fresh
}

func holds(t *testing.T, path, want string) {
	t.Helper()
	data, err := os.ReadFile(path)
	if want == "" && errors.Is(err, os.ErrNotExist) {
		return
	}
	if string(data) != want {
		t.Errorf("%s holds %q, %v; want %q", filepath.Base(path), data, err, want)
	}
}

func TestSwap(t *testing.T) {
	exe, fresh := installed(t)
	os.WriteFile(exe+oldEnd, []byte("older"), 0o600)
	if err := CanReplace(exe); err != nil {
		t.Fatal(err)
	}
	if err := Swap(exe, fresh); err != nil {
		t.Fatal(err)
	}
	holds(t, exe, "new")
	holds(t, exe+oldEnd, "old")
	holds(t, fresh, "")

	if err := Undo(exe, fresh); err != nil {
		t.Fatal(err)
	}
	holds(t, exe, "old")
	holds(t, fresh, "new")
	holds(t, exe+oldEnd, "")

	if err := Swap(exe, fresh); err != nil {
		t.Fatal(err)
	}
	other := filepath.Join(filepath.Dir(exe), "เอกสาร.tmp")
	os.WriteFile(other, []byte("of the user"), 0o600)
	os.WriteFile(fresh, []byte("half"), 0o600)
	if err := Sweep(exe); err != nil {
		t.Fatal(err)
	}
	holds(t, exe, "new")
	holds(t, exe+oldEnd, "")
	holds(t, fresh, "")
	holds(t, other, "of the user")
}

func TestSwapFails(t *testing.T) {
	exe, fresh := installed(t)
	os.Remove(fresh) // the second renaming fails
	if err := Swap(exe, fresh); !errors.Is(err, ErrInstall) {
		t.Error(err)
	}
	holds(t, exe, "old")
	holds(t, exe+oldEnd, "")

	exe, fresh = installed(t)
	os.MkdirAll(filepath.Join(exe+oldEnd, "x"), 0o700) // cannot be removed
	if err := Swap(exe, fresh); !errors.Is(err, ErrOldInUse) {
		t.Error(err)
	}
	holds(t, exe, "old")
	holds(t, fresh, "new")

	exe, fresh = installed(t)
	os.Remove(exe) // moved away by the user
	if err := Swap(exe, fresh); !errors.Is(err, ErrInstall) {
		t.Error(err)
	}
	holds(t, exe, "")
}

func TestClosedFolder(t *testing.T) {
	exe, _ := installed(t)
	dir := filepath.Dir(exe)
	icacls := filepath.Join(os.Getenv("SystemRoot"), "System32", "icacls.exe")
	if out, err := exec.Command(icacls, dir, "/deny", "*S-1-1-0:(WD)").CombinedOutput(); err != nil {
		t.Skipf("%v: %s", err, out)
	}
	defer exec.Command(icacls, dir, "/remove:d", "*S-1-1-0").Run()
	if err := CanReplace(exe); !errors.Is(err, ErrFolder) {
		t.Error(err)
	}
	s, srv := server(t, func(http.ResponseWriter, *http.Request) { t.Error("downloaded for nothing") })
	if _, err := s.Download(t.Context(), release([]byte("x"), srv.URL), dir, func(float64) {}); !errors.Is(err, ErrFolder) {
		t.Error(err)
	}
}

func TestNote(t *testing.T) {
	now := time.Date(2026, 12, 24, 8, 0, 0, 0, time.UTC)
	for ago, want := range map[time.Duration]bool{0: false, 23 * time.Hour: false, 24 * time.Hour: true, 1000 * time.Hour: true, -time.Hour: true} {
		if got := (Note{Checked: now.Add(-ago)}).Due(now); got != want {
			t.Errorf("checked %s ago: %v", ago, got)
		}
	}
	for version, want := range map[string]string{"2.1.0": "2.1.0", "2.0.0": "", "1.0.0": "", "": "", "<b>": ""} {
		if got := (Note{Version: version}).Newer(Version{2, 0, 0}); got != want {
			t.Errorf("%q: %q", version, got)
		}
	}
	path := filepath.Join(t.TempDir(), "update.json")
	if n := ReadNote(path); !n.Due(now) {
		t.Error("the first start does not check")
	}
	os.WriteFile(path, []byte(`{"checked":"2026-12-24T07:00:00Z","version":"2.`), 0o600)
	if n := ReadNote(path); n != (Note{}) {
		t.Errorf("damaged file: %+v", n)
	}
}
