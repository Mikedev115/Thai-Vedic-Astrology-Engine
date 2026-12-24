package places

import (
	"context"
	_ "embed"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"math"
	"net"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"sync"
	"time"
)

// Errors of the online search, wrapped with details. A cancelled context gives
// its own error.
var (
	ErrOffline = errors.New("no connection to the place search")
	ErrTimeout = errors.New("the place search did not answer in time")
	ErrService = errors.New("the place search refused or gave no usable answer")
)

const (
	nominatim   = "https://nominatim.openstreetmap.org/search"
	userAgent   = "AetoxAstro/2.0 (Windows desktop app)"
	onlineLimit = 15
	cacheSize   = 100
)

// Online searches with Nominatim of OpenStreetMap. Its rules ask for an own
// User-Agent, at most one request a second, kept answers, no search while typing
// and a visible "© OpenStreetMap contributors"
// (operations.osmfoundation.org/policies/nominatim). Only the text is sent.
type Online struct {
	client *http.Client
	url    string
	pause  time.Duration

	mu   sync.Mutex // held during a request, so that they go one by one
	last time.Time
	kept map[string][]Place
}

// NewOnline prepares the search; it does not connect.
func NewOnline() *Online {
	return &Online{
		client: &http.Client{Timeout: 12 * time.Second},
		url:    nominatim, pause: time.Second, kept: map[string][]Place{},
	}
}

// Search looks a text up in the whole world.
func (o *Online) Search(ctx context.Context, query string) ([]Place, error) {
	query = strings.Join(strings.Fields(query), " ")
	o.mu.Lock()
	defer o.mu.Unlock()
	if found, ok := o.kept[query]; ok {
		return found, nil
	}
	select {
	case <-time.After(time.Until(o.last.Add(o.pause))):
	case <-ctx.Done():
		return nil, ctx.Err()
	}
	found, err := o.ask(ctx, query)
	o.last = time.Now()
	if err != nil {
		return nil, err
	}
	if len(o.kept) >= cacheSize {
		clear(o.kept)
	}
	o.kept[query] = found
	return found, nil
}

func (o *Online) ask(ctx context.Context, query string) ([]Place, error) {
	q := url.Values{
		"q": {query}, "format": {"jsonv2"}, "addressdetails": {"1"},
		"limit": {strconv.Itoa(onlineLimit)}, "accept-language": {"th,en"},
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, o.url+"?"+q.Encode(), nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("User-Agent", userAgent)
	resp, err := o.client.Do(req)
	if err != nil {
		return nil, broken(ctx, err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("%w: status %d", ErrService, resp.StatusCode)
	}
	data, err := io.ReadAll(io.LimitReader(resp.Body, 4<<20))
	if err != nil {
		return nil, broken(ctx, err)
	}
	var results []result
	if err := json.Unmarshal(data, &results); err != nil { // a login page of a hotel, for example
		return nil, fmt.Errorf("%w: %w", ErrService, err)
	}
	found := []Place{}
	for _, r := range results {
		if p, ok := r.place(); ok && !listed(found, p) {
			found = append(found, p)
		}
	}
	return found, nil
}

func broken(ctx context.Context, err error) error {
	if ctx.Err() != nil {
		return ctx.Err()
	}
	if e, ok := errors.AsType[net.Error](err); ok && e.Timeout() {
		return fmt.Errorf("%w: %w", ErrTimeout, err)
	}
	return fmt.Errorf("%w: %w", ErrOffline, err)
}

// result is one answer of Nominatim.
type result struct {
	Lat         string `json:"lat"`
	Lon         string `json:"lon"`
	Name        string `json:"name"`
	DisplayName string `json:"display_name"`
	Address     struct {
		Province    string `json:"province"`
		State       string `json:"state"`
		Region      string `json:"region"`
		County      string `json:"county"`
		Country     string `json:"country"`
		CountryCode string `json:"country_code"`
	} `json:"address"`
}

func (r result) place() (Place, bool) {
	lat, err1 := strconv.ParseFloat(r.Lat, 64)
	lon, err2 := strconv.ParseFloat(r.Lon, 64)
	if err1 != nil || err2 != nil || !(math.Abs(lat) < 90) || !(math.Abs(lon) <= 180) {
		return Place{}, false
	}
	p := Place{Name: r.Name, Lat: lat, Lon: lon, Timezone: countryZones()[r.Address.CountryCode]}
	if p.Name == "" {
		p.Name, _, _ = strings.Cut(r.DisplayName, ",")
	}
	region := firstOf(r.Address.Province, r.Address.State, r.Address.Region, r.Address.County)
	if r.Address.CountryCode == "th" {
		// Written like the offline list: no "จังหวัด" and no "อำเภอ".
		p.Name = strings.TrimPrefix(strings.TrimPrefix(p.Name, "อำเภอ"), "จังหวัด")
		p.Province = strings.TrimPrefix(region, "จังหวัด")
	} else if region != "" && region != r.Address.Country {
		p.Province = region + ", " + r.Address.Country
	} else {
		p.Province = r.Address.Country
	}
	return p, p.Name != ""
}

func firstOf(list ...string) string {
	for _, s := range list {
		if s != "" {
			return s
		}
	}
	return ""
}

// listed reports whether the same place is there already: OpenStreetMap often
// has a point and an area for one town.
func listed(list []Place, p Place) bool {
	for _, x := range list {
		if x.Name == p.Name && x.Province == p.Province && math.Abs(x.Lat-p.Lat) < 0.1 && math.Abs(x.Lon-p.Lon) < 0.1 {
			return true
		}
	}
	return false
}

// zones.tsv has the countries with a single timezone, from zone.tab of the tz
// database (public domain). Elsewhere the zone depends on the exact spot, which
// needs a large map of borders, so the user is asked. Vietnam is left out
// although it has one entry: that one is only right for the south before 1975.
//
//go:embed zones.tsv
var zoneList string

var countryZones = sync.OnceValue(func() map[string]string {
	zones := map[string]string{}
	for line := range strings.Lines(zoneList) {
		if country, zone, ok := strings.Cut(strings.TrimSpace(line), "\t"); ok {
			zones[country] = zone
		}
	}
	return zones
})
