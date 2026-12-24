package export

import (
	"encoding/xml"
	"fmt"
	"io"
	"math"
	"regexp"
	"strconv"
	"strings"
	"testing"

	"aetoxastro/internal/chart"
	"aetoxastro/internal/model"
)

func TestSignAt(t *testing.T) {
	w := cross{0, 128, 27}
	for sign, p := range map[int][2]float64{
		1: {0, 100}, 2: {-45, 90}, 3: {-90, 45}, 4: {-100, 0}, 5: {-90, -45}, 6: {-45, -90},
		7: {0, -100}, 8: {45, -90}, 9: {90, -45}, 10: {100, 0}, 11: {90, 45}, 12: {45, 90},
	} {
		if got := w.signAt(p[0], p[1], 0); got != sign {
			t.Errorf("point %v is in sign %d, want %d", p, got, sign)
		}
	}
}

// box is what a numeral covers on a wheel, relative to the centre, y upward.
// round marks the disc of the lagna.
type box struct {
	left, right, bottom, top float64
	round                    bool
}

var svgDisc = regexp.MustCompile(`<circle cx="([-\d.]+)" cy="([-\d.]+)" r="([-\d.]+)" fill="` + red + `"`)

func num(s string) float64 { v, _ := strconv.ParseFloat(s, 64); return v }

// inked reads the numerals and the lagna disc back from a drawing. The ink of the
// numerals was measured on a printed page, apart from the constants of wheel.go.
func inked(svg string, w cross) []box {
	var out []box
	for _, m := range svgText.FindAllStringSubmatch(svg, -1) {
		if len([]rune(m[4])) != 1 {
			continue
		}
		x, base, size := num(m[1])-w.centre, w.centre-num(m[2]), num(m[3])
		if math.Hypot(x, base) < w.r {
			out = append(out, box{x - 0.319*size, x + 0.307*size, base - 0.011*size, base + 0.596*size, false})
		}
	}
	for _, m := range svgDisc.FindAllStringSubmatch(svg, -1) {
		x, y, r := num(m[1])-w.centre, w.centre-num(m[2]), num(m[3])
		if math.Hypot(x, y) < w.r-r {
			out = append(out, box{x - r, x + r, y - r, y + r, true})
		}
	}
	return out
}

// clearance is the smallest free distance between a box and the lines of the
// wheel, negative when a line goes through it.
func clearance(b box, w cross) float64 {
	free := math.Inf(1)
	corners, radius := [][2]float64{{b.left, b.bottom}, {b.left, b.top}, {b.right, b.bottom}, {b.right, b.top}}, 0.0
	if b.round {
		corners, radius = [][2]float64{{(b.left + b.right) / 2, (b.bottom + b.top) / 2}}, (b.right-b.left)/2
	}
	for _, line := range []func(x, y float64) float64{
		func(x, y float64) float64 { return x - w.h },
		func(x, y float64) float64 { return x + w.h },
		func(x, y float64) float64 { return y - w.h },
		func(x, y float64) float64 { return y + w.h },
		func(x, y float64) float64 { return (x - y) / math.Sqrt2 },
		func(x, y float64) float64 { return (x + y) / math.Sqrt2 },
	} {
		low, high := math.Inf(1), math.Inf(-1)
		for _, c := range corners {
			low, high = min(low, line(c[0], c[1])), max(high, line(c[0], c[1]))
		}
		inStrip := b.right < w.h && b.left > -w.h || b.top < w.h && b.bottom > -w.h
		diagonal := math.Abs(line(1, 1)) < 1e-9 || math.Abs(line(1, -1)) < 1e-9
		if diagonal && inStrip { // the diagonals end at the cross
			continue
		}
		free = min(free, max(low, -high))
	}
	for _, c := range corners {
		free = min(free, w.r-math.Hypot(c[0], c[1]))
	}
	return free - radius
}

// However many bodies share a sign, no numeral touches a line or another one, and
// up to five keep a good size.
func TestNumeralsTouchNothing(t *testing.T) {
	for _, w := range []struct {
		cross
		size, gap, air float64
	}{{cross{150, 128, 27}, 21, 19, 1.4}, {cross{500, 176, 36}, 31, 28, 2}} {
		for sign := 1; sign <= 12; sign++ {
			for n := 1; n <= 11; n++ {
				for _, lagna := range []bool{false, true} {
					bodies := model.Planets
					if lagna {
						bodies = append([]model.Body{model.Lagna}, model.Planets...)
					}
					if n > len(bodies) {
						continue
					}
					var p []model.Placement
					for _, b := range bodies[:n] {
						p = append(p, model.Placement{Position: model.Position{Body: b}, Sign: sign})
					}
					var d drawing
					w.draw(&d, p, w.size, w.gap)
					boxes := inked(d.String(), w.cross)
					if len(boxes) != n {
						t.Fatalf("sign %d: %d numerals drawn, want %d", sign, len(boxes), n)
					}
					for i, a := range boxes {
						if free := clearance(a, w.cross); free < w.air {
							t.Errorf("R %.0f sign %d with %d, lagna %v: %.1f to a line", w.r, sign, n, lagna, free)
						}
						for _, b := range boxes[:i] {
							if apart := max(a.left-b.right, b.left-a.right, a.bottom-b.top, b.bottom-a.top); apart < w.air {
								t.Errorf("R %.0f sign %d with %d, lagna %v: %.1f between two numerals", w.r, sign, n, lagna, apart)
							}
						}
					}
					scale := w.spots(bodies[:n], sign, w.size, w.gap)[0].scale
					if n <= 5 && scale < 0.7 || scale < 0.45 {
						t.Errorf("R %.0f sign %d with %d, lagna %v: only %.0f%% of the size", w.r, sign, n, lagna, 100*scale)
					}
				}
			}
		}
	}
}

var svgText = regexp.MustCompile(`<text x="([-\d.]+)" y="([-\d.]+)" font-size="([-\d.]+)"[^>]*>([^<]+)</text>`)

// drawn reads the numerals back from a drawing with the sign cell they are in.
func drawn(t *testing.T, svg string, w cross) map[string]int {
	t.Helper()
	out := map[string]int{}
	for _, m := range svgText.FindAllStringSubmatch(svg, -1) {
		if len([]rune(m[4])) != 1 && m[4] != "ลั" {
			continue
		}
		x, y := num(m[1])-w.centre, w.centre-(num(m[2])-num(m[3])*0.3)
		if sign := w.signAt(x, y, 0); sign != 0 {
			if _, twice := out[m[4]]; twice {
				t.Errorf("%s is drawn twice", m[4])
			}
			out[m[4]] = sign
		}
	}
	return out
}

func TestWheelsMatchCharts(t *testing.T) {
	people := []model.BirthData{somying, somchai, moment}
	for d := 1; d <= 25; d++ {
		b := somying
		b.Year, b.Month, b.Day, b.Hour = 1930+4*d, 1+d%12, d, d%24
		people = append(people, b)
	}
	small, middle := cross{150, 128, 27}, cross{500, 176, 36}
	for _, b := range people {
		c := chartOf(t, b)
		for _, div := range []model.Division{c.D1, c.D3, c.D9} {
			got := drawn(t, smallWheel(div.Name, div.Placements), small)
			for _, p := range div.Placements {
				if got[chart.Numeral(p.Body)] != p.Sign {
					t.Errorf("%d %s: %s is drawn in sign %d, want %d", b.Year, div.Name, p.Body, got[chart.Numeral(p.Body)], p.Sign)
				}
			}
		}
		svg := dial(c.D1.Placements, c.D1.Placements, c.D9.Placements, c.D1.LagnaSign)
		wellFormed(t, svg)
		inner := drawn(t, svg[strings.Index(svg, `r="176.0"`):], middle)
		for _, p := range c.D1.Placements {
			if inner[chart.Numeral(p.Body)] != p.Sign {
				t.Errorf("%d dial: %s is drawn in sign %d, want %d", b.Year, p.Body, inner[chart.Numeral(p.Body)], p.Sign)
			}
			// The dot on the outer ring marks the exact longitude.
			x, y := polar(75+p.Longitude, 382, 500)
			if !strings.Contains(svg, fmt.Sprintf(`<circle cx="%.1f" cy="%.1f" r="5.0"`, x, y)) {
				t.Errorf("%d dial: no dot for %s", b.Year, p.Body)
			}
			if !strings.Contains(svg, ">"+degrees(p.DegreeInSign)+"<") {
				t.Errorf("%d dial: no degrees for %s", b.Year, p.Body)
			}
		}
	}
}

func wellFormed(t *testing.T, svg string) {
	t.Helper()
	d := xml.NewDecoder(strings.NewReader(svg))
	for {
		if _, err := d.Token(); err == io.EOF {
			return
		} else if err != nil {
			t.Fatalf("SVG: %v", err)
		}
	}
}

// Badges keep their order and their distance, also when every body is together
// or all of them stand in one half of the sky.
func TestSpread(t *testing.T) {
	for name, lon := range map[string]func(i int) float64{
		"together": func(i int) float64 { return 359.9 },
		"half sky": func(i int) float64 { return float64(i) * 15 },
		"close":    func(i int) float64 { return math.Mod(355+float64(i)*1.1, 360) },
	} {
		var p []model.Placement
		for i, b := range append([]model.Body{model.Lagna}, model.Planets...) {
			p = append(p, model.Placement{Position: model.Position{Body: b, Longitude: lon(i)}})
		}
		out := spread(p)
		for i := range out {
			next, turn := (i+1)%len(out), 0.0
			if next == 0 {
				next, turn = 0, 360
			}
			if gap := out[next].at + turn - out[i].at; gap < badgeGap-0.05 {
				t.Errorf("%s: badges %d and %d are %.2f° apart", name, i, next, gap)
			}
			if name == "half sky" && math.Abs(out[i].at-out[i].lon) > 0.01 {
				t.Errorf("%s: badge %d moved without need", name, i)
			}
		}
	}
}

func TestDialHouseNames(t *testing.T) {
	c := chartOf(t, somying)
	svg := dial(c.D1.Placements, c.D1.Placements, c.D9.Placements, c.D1.LagnaSign)
	names := svg[strings.Index(svg, "<rect"):]
	for sign := 1; sign <= 12; sign++ {
		at := strings.Index(names, ">"+chart.SignName(sign)+"<")
		if at < 0 {
			t.Fatalf("no name for sign %d", sign)
		}
		house := svgText.FindStringSubmatch(names[at+1:])[4]
		if want := chart.HouseName((sign-c.D1.LagnaSign+12)%12 + 1); house != want {
			t.Errorf("%s is called %s, want %s", chart.SignName(sign), house, want)
		}
	}
}
