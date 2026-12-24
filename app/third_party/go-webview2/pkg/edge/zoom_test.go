package edge

import "testing"

func TestZoomMessage(t *testing.T) {
	for message, want := range map[string]float64{"aetox:zoom:1.25": 1.25, "aetox:zoom:0.7": 0.7, "aetox:zoom:2": 2} {
		if got, ok := zoomMessage(message); !ok || got != want {
			t.Errorf("%s: %v, %v", message, got, ok)
		}
	}
	for _, message := range []string{"", "drag", "aetox:zoom:", "aetox:zoom:0", "aetox:zoom:-1", "aetox:zoom:NaN", "aetox:zoom:Inf", "aetox:zoom:99", "C{}"} {
		if _, ok := zoomMessage(message); ok {
			t.Errorf("%q was taken", message)
		}
	}
}
