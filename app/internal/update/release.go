// Package update finds a newer version of the program among its GitHub releases,
// downloads it and puts it in the place of the running file. docs/updating.md
// describes the whole way.
package update

import (
	"context"
	"crypto/sha256"
	"crypto/x509"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/url"
	"slices"
	"strings"
	"time"
	"unicode"
)

// Errors of this package, wrapped with details. A cancelled context gives its
// own error.
var (
	ErrOffline   = errors.New("no connection to GitHub")
	ErrTimeout   = errors.New("GitHub did not answer in time")
	ErrBusy      = errors.New("GitHub limits the requests of this address")
	ErrNoRelease = errors.New("there is no release")
	ErrService   = errors.New("GitHub gave no usable answer")
	ErrRefused   = errors.New("the address is not one of GitHub")
	ErrDamaged   = errors.New("the file is not the published one")
	ErrDiskFull  = errors.New("the disk is full")
	ErrFolder    = errors.New("the program cannot be replaced in its folder")
	ErrOldInUse  = errors.New("the file of the version before is still there")
	ErrInstall   = errors.New("the new version was not installed")
	ErrStart     = errors.New("the new version did not start")
	ErrBroken    = errors.New("the program could not be put back")
)

const (
	repo = "Mikedev115/Thai-Vedic-Astrology-Engine"

	// Page is where people download the program. It is fixed: an address in an
	// answer of the server is never opened.
	Page = "https://github.com/" + repo + "/releases/latest"

	assetName = "AetoxAstro.exe"

	// CommandLine is the name of the command line program in a release.
	CommandLine = "astro.exe"
)

// For a test against a server of one's own a build can change these with
// -ldflags "-X aetoxastro/internal/update.apiBase=https://127.0.0.1:8443", and so
// on. Nothing else can: no argument, no environment variable and no setting.
// Releases are built without them.
var (
	apiBase   = "https://api.github.com"
	fileHosts = "github.com,*.githubusercontent.com"
	testCert  = "" // base64 of a DER certificate to trust besides those of Windows
)

const (
	maxAnswer = 2 << 20
	maxFile   = 1 << 30
	maxNotes  = 8000 // characters
)

// Source asks GitHub for the releases.
type Source struct {
	Transport http.RoundTripper // replaced in tests
	Asset     string            // the file of a release to install
	api       string
	apiHosts  []string
	fileHosts []string
	agent     string
	limit     time.Duration // for an answer
	stall     time.Duration // a download without new data ends after this
}

// NewSource prepares the requests; it does not connect. They say which version of
// the program asks, and nothing about the user.
func NewSource(version string) *Source {
	t := http.DefaultTransport.(*http.Transport).Clone()
	t.DisableCompression = true // the size of a file is checked
	if der, err := base64.StdEncoding.DecodeString(testCert); err == nil && len(der) > 0 {
		if cert, err := x509.ParseCertificate(der); err == nil {
			trustAlso(t, cert)
		}
	}
	s := &Source{Transport: t, Asset: assetName, api: apiBase, fileHosts: strings.Split(fileHosts, ","),
		agent: "AetoxAstro/" + version, limit: 15 * time.Second, stall: 30 * time.Second}
	if u, err := url.Parse(apiBase); err == nil {
		s.apiHosts = []string{u.Host}
	}
	return s
}

// Release is a published version.
type Release struct {
	Version Version
	Notes   string // plain text
	Size    int64  // of the program, 0 when it cannot be installed from here

	url string
	sum [sha256.Size]byte
}

// Installable reports whether the release has the program and its checksum.
func (r *Release) Installable() bool { return r.url != "" }

// Same reports whether both are the same file.
func (r *Release) Same(other *Release) bool {
	return r != nil && other != nil && r.Version == other.Version && r.Size == other.Size && r.sum == other.sum
}

// Latest returns the newest release, or nil when it is not a version of the
// program that can be offered.
func (s *Source) Latest(ctx context.Context) (*Release, error) {
	limited, cancel := context.WithTimeout(ctx, s.limit)
	defer cancel()
	resp, err := s.get(limited, s.api+"/repos/"+repo+"/releases/latest", s.apiHosts)
	if err != nil {
		return nil, broken(ctx, err)
	}
	defer resp.Body.Close()
	switch resp.StatusCode {
	case http.StatusOK:
	case http.StatusForbidden, http.StatusTooManyRequests:
		return nil, fmt.Errorf("%w: status %d", ErrBusy, resp.StatusCode)
	case http.StatusNotFound:
		return nil, ErrNoRelease
	default:
		return nil, fmt.Errorf("%w: status %d", ErrService, resp.StatusCode)
	}
	data, err := io.ReadAll(io.LimitReader(resp.Body, maxAnswer+1))
	if err != nil {
		return nil, broken(ctx, err)
	}
	if len(data) > maxAnswer {
		return nil, fmt.Errorf("%w: the answer is too long", ErrService)
	}
	return parse(data, s.Asset)
}

func parse(data []byte, asset string) (*Release, error) {
	var answer struct {
		Tag        string `json:"tag_name"`
		Body       string `json:"body"`
		Draft      bool   `json:"draft"`
		Prerelease bool   `json:"prerelease"`
		Assets     []struct {
			Name   string `json:"name"`
			Size   int64  `json:"size"`
			Digest string `json:"digest"`
			URL    string `json:"browser_download_url"`
		} `json:"assets"`
	}
	if err := json.Unmarshal(data, &answer); err != nil { // a login page of a hotel, for example
		return nil, fmt.Errorf("%w: %w", ErrService, err)
	}
	version, ok := parseTag(answer.Tag)
	if !ok || answer.Draft || answer.Prerelease {
		return nil, nil
	}
	r := &Release{Version: version, Notes: plain(answer.Body)}
	for _, a := range answer.Assets {
		sum, ok := parseDigest(a.Digest)
		if a.Name == asset && ok && a.Size > 0 && a.Size <= maxFile && a.URL != "" {
			r.Size, r.url, r.sum = a.Size, a.URL, sum
			break
		}
	}
	return r, nil
}

func parseDigest(s string) (sum [sha256.Size]byte, ok bool) {
	digits, ok := strings.CutPrefix(s, "sha256:")
	data, err := hex.DecodeString(digits)
	if !ok || err != nil || len(data) != len(sum) {
		return sum, false
	}
	return [sha256.Size]byte(data), true
}

// plain keeps the text of the notes and drops what could change how it looks.
func plain(s string) string {
	s = strings.Map(func(r rune) rune {
		if r != '\n' && r != '\t' && unicode.IsControl(r) || unicode.Is(unicode.Bidi_Control, r) {
			return -1
		}
		return r
	}, s)
	s = strings.TrimSpace(s)
	if text := []rune(s); len(text) > maxNotes {
		s = string(text[:maxNotes]) + "…"
	}
	return s
}

// get asks for an address of one of the hosts. Redirects cannot leave them.
func (s *Source) get(ctx context.Context, address string, hosts []string) (*http.Response, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, address, nil)
	if err != nil {
		return nil, fmt.Errorf("%w: %w", ErrRefused, err)
	}
	if !allowed(req.URL, hosts) {
		return nil, ErrRefused
	}
	req.Header.Set("User-Agent", s.agent)
	client := &http.Client{Transport: s.Transport, CheckRedirect: func(next *http.Request, before []*http.Request) error {
		if len(before) > 5 || !allowed(next.URL, hosts) {
			return ErrRefused
		}
		next.Header.Del("Referer")
		return nil
	}}
	return client.Do(req)
}

func allowed(u *url.URL, hosts []string) bool {
	host := strings.ToLower(u.Host)
	return u.Scheme == "https" && u.User == nil && slices.ContainsFunc(hosts, func(h string) bool {
		if parent, ok := strings.CutPrefix(h, "*"); ok {
			return strings.HasSuffix(host, parent) && len(host) > len(parent)
		}
		return host == h
	})
}

// broken names the reason for which a request has failed.
func broken(ctx context.Context, err error) error {
	if ctx.Err() != nil {
		return ctx.Err()
	}
	if errors.Is(err, ErrRefused) {
		return err
	}
	if e, ok := errors.AsType[net.Error](err); ok && e.Timeout() || errors.Is(err, context.DeadlineExceeded) {
		return fmt.Errorf("%w: %w", ErrTimeout, err)
	}
	return fmt.Errorf("%w: %w", ErrOffline, err)
}
