package edge

import (
	"strconv"
	"strings"
)

// zoomMessage reads "aetox:zoom:1.25", with which the page sets its size. This
// way the call arrives on the thread of the window, as WebView2 demands, and
// Wails has no other. AETOX PATCH
func zoomMessage(message string) (zoom float64, ok bool) {
	number, ok := strings.CutPrefix(message, "aetox:zoom:")
	if !ok {
		return 0, false
	}
	zoom, err := strconv.ParseFloat(number, 64)
	return zoom, err == nil && zoom >= 0.25 && zoom <= 5
}
