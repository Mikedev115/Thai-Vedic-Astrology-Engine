package places

import (
	"context"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"testing"
	"time"
	_ "time/tzdata"
)

const answers = `[
 {"lat":"35.6769","lon":"139.7639","name":"โตเกียว","display_name":"โตเกียว, ประเทศญี่ปุ่น","address":{"province":"โตเกียว","country":"ประเทศญี่ปุ่น","country_code":"jp"}},
 {"lat":"35.6812","lon":"139.7671","name":"โตเกียว","display_name":"x","address":{"province":"โตเกียว","country":"ประเทศญี่ปุ่น","country_code":"jp"}},
 {"lat":"40.7127","lon":"-74.0060","name":"","display_name":"New York, United States","address":{"state":"New York","country":"United States","country_code":"us"}},
 {"lat":"16.2","lon":"104.55","name":"อำเภอเลิงนกทา","display_name":"x","address":{"province":"จังหวัดยโสธร","country":"ประเทศไทย","country_code":"th"}},
 {"lat":"x","lon":"1","name":"broken"},
 {"lat":"91","lon":"1","name":"off the map"}
]`

func server(t *testing.T, h http.HandlerFunc) *Online {
	t.Helper()
	s := httptest.NewServer(h)
	t.Cleanup(s.Close)
	o := NewOnline()
	o.url, o.pause = s.URL, 0
	return o
}

func TestOnline(t *testing.T) {
	asked := 0
	o := server(t, func(w http.ResponseWriter, r *http.Request) {
		asked++
		if r.UserAgent() != userAgent || r.URL.Query().Get("q") != "โตเกียว tower" || r.Header.Get("Referer") != "" {
			t.Errorf("sent %s with %v", r.URL, r.Header)
		}
		io.WriteString(w, answers)
	})
	want := []Place{
		{"โตเกียว", "โตเกียว, ประเทศญี่ปุ่น", 35.6769, 139.7639, "Asia/Tokyo"},
		{"New York", "New York, United States", 40.7127, -74.006, ""},
		{"เลิงนกทา", "ยโสธร", 16.2, 104.55, "Asia/Bangkok"},
	}
	for range 2 { // the second time from memory
		got, err := o.Search(t.Context(), " โตเกียว  tower ")
		if err != nil || fmt.Sprint(got) != fmt.Sprint(want) {
			t.Errorf("got %+v, %v", got, err)
		}
	}
	if asked != 1 {
		t.Errorf("asked %d times", asked)
	}
}

func TestOnlineErrors(t *testing.T) {
	for name, c := range map[string]struct {
		h    http.HandlerFunc
		want error
	}{
		"blocked": {func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(429) }, ErrService},
		"login":   {func(w http.ResponseWriter, _ *http.Request) { io.WriteString(w, "<html>") }, ErrService},
		"cut":     {func(w http.ResponseWriter, _ *http.Request) { panic(http.ErrAbortHandler) }, ErrOffline},
		"slow":    {func(_ http.ResponseWriter, r *http.Request) { time.Sleep(300 * time.Millisecond) }, ErrTimeout},
	} {
		o := server(t, c.h)
		o.client.Timeout = 100 * time.Millisecond
		if _, err := o.Search(t.Context(), "a"); !errors.Is(err, c.want) {
			t.Errorf("%s: %v", name, err)
		}
		if len(o.kept) != 0 {
			t.Errorf("%s: the failure was kept", name)
		}
	}
	o := NewOnline()
	o.url = "http://127.0.0.1:1/"
	if _, err := o.Search(t.Context(), "a"); !errors.Is(err, ErrOffline) {
		t.Errorf("offline: %v", err)
	}
	ctx, cancel := context.WithCancel(t.Context())
	cancel()
	if _, err := o.Search(ctx, "b"); !errors.Is(err, context.Canceled) {
		t.Errorf("cancelled: %v", err)
	}
}

func TestOnlineWaits(t *testing.T) {
	var times []time.Time
	o := server(t, func(w http.ResponseWriter, _ *http.Request) {
		times = append(times, time.Now())
		io.WriteString(w, "[]")
	})
	o.pause = 80 * time.Millisecond
	for _, q := range []string{"a", "b"} {
		if got, err := o.Search(t.Context(), q); err != nil || got == nil {
			t.Error(got, err)
		}
	}
	if d := times[1].Sub(times[0]); d < o.pause {
		t.Errorf("two requests within %v", d)
	}
}

// Run with AETOX_ONLINE=1 to ask the real service a few times.
func TestRealService(t *testing.T) {
	if os.Getenv("AETOX_ONLINE") == "" {
		t.Skip("needs the internet")
	}
	o := NewOnline()
	for _, q := range []string{"London", "New York", "ปัว น่าน"} {
		got, err := o.Search(t.Context(), q)
		if err != nil || len(got) == 0 {
			t.Fatal(q, got, err)
		}
		t.Logf("%s: %+v", q, got[:min(2, len(got))])
	}
}
