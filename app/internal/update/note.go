package update

import (
	"encoding/json"
	"os"
	"time"
)

// pause is the time between two checks that nobody asked for.
const pause = 24 * time.Hour

// Note is what the program remembers of its last check.
type Note struct {
	Checked time.Time `json:"checked"`
	Version string    `json:"version"` // the newer one found, or ""
}

// ReadNote reads a note. One that is missing or damaged is empty.
func ReadNote(path string) Note {
	var n Note
	data, err := os.ReadFile(path)
	if err != nil || json.Unmarshal(data, &n) != nil {
		return Note{}
	}
	return n
}

// Due reports whether it is time to check again. A check in the future is one
// from before the clock was set back.
func (n Note) Due(now time.Time) bool {
	since := now.Sub(n.Checked)
	return since < 0 || since >= pause
}

// Newer is the version found when it is still newer than this program, else "".
func (n Note) Newer(current Version) string {
	if v, ok := ParseVersion(n.Version); ok && v.After(current) {
		return n.Version
	}
	return ""
}
