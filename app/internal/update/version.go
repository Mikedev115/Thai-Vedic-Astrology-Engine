package update

import (
	"fmt"
	"regexp"
	"slices"
	"strconv"
	"strings"
)

// Version is the X, Y and Z of a version X.Y.Z.
type Version [3]int

var versionText = regexp.MustCompile(`^(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})$`)

// ParseVersion reads X.Y.Z and nothing else.
func ParseVersion(s string) (v Version, ok bool) {
	parts := versionText.FindStringSubmatch(s)
	if parts == nil {
		return v, false
	}
	for i := range v {
		v[i], _ = strconv.Atoi(parts[i+1])
	}
	return v, true
}

// parseTag reads the name of a release, vX.Y.Z.
func parseTag(s string) (Version, bool) {
	number, ok := strings.CutPrefix(s, "v")
	if !ok {
		return Version{}, false
	}
	return ParseVersion(number)
}

func (v Version) String() string { return fmt.Sprintf("%d.%d.%d", v[0], v[1], v[2]) }

// After reports whether v is newer than old.
func (v Version) After(old Version) bool { return slices.Compare(v[:], old[:]) > 0 }
