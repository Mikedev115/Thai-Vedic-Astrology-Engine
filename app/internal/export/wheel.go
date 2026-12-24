package export

import (
	"cmp"
	"fmt"
	"math"
	"slices"
	"strings"

	"aetoxastro/internal/chart"
	"aetoxastro/internal/model"
)

// The two drawings of the approved mockup: the traditional square-and-cross
// wheel and the จักรราศีวิภาค dial around it. Aries is on top and the signs run
// counterclockwise. Angles are in degrees, counterclockwise from the right.

const (
	ink   = "#1d1d1f"
	mute  = "#6a6a6f"
	line  = "#d2d2d7"
	paper = "#ffffff"
	red   = "#d70015" // ลัคนา alone
)

// ringLords are the sign lords on the ตรียางค์ and นวางค์ rings of the dial. By
// tradition these rings give both Capricorn and Aquarius to Saturn, unlike the
// lordships in the tables, where Rahu rules Aquarius.
var ringLords = [12]string{"๓", "๖", "๔", "๒", "๑", "๔", "๖", "๓", "๕", "๗", "๗", "๕"}

type drawing struct{ strings.Builder }

func (d *drawing) add(format string, a ...any) { fmt.Fprintf(d, format, a...) }

func polar(angle, r, centre float64) (x, y float64) {
	s, c := math.Sincos(angle * math.Pi / 180)
	return centre + r*c, centre - r*s
}

func (d *drawing) circle(x, y, r float64, fill, stroke string, width float64) {
	d.add(`<circle cx="%.1f" cy="%.1f" r="%.1f" fill="%s" stroke="%s" stroke-width="%.1f"/>`, x, y, r, fill, stroke, width)
}

func (d *drawing) lines(path, stroke string, width float64) {
	d.add(`<path d="%s" fill="none" stroke="%s" stroke-width="%.1f"/>`, path, stroke, width)
}

// label centres a text on a point. The baseline is placed by hand because PDF
// readers and browsers agree on it, unlike dominant-baseline.
func (d *drawing) label(s string, x, y, size float64, weight int, fill string) {
	d.add(`<text x="%.1f" y="%.1f" font-size="%.1f" font-weight="%d" fill="%s">%s</text>`, x, y+size*0.3, size, weight, fill, s)
}

// arc writes a label along the ring, upright on the upper half and turned so
// that it is never upside down on the lower half.
func (d *drawing) arc(s string, angle, r, size float64, weight int, fill string) {
	x, y := polar(angle, r, dialCentre)
	a := math.Mod(math.Mod(angle, 360)+360, 360)
	turn := 90 - a
	if a > 180 {
		turn += 180
	}
	d.add(`<g transform="rotate(%.2f %.1f %.1f)">`, turn, x, y)
	d.label(s, x, y, size, weight, fill)
	d.WriteString(`</g>`)
}

// rays are n lines from radius r1 to r2, starting at 0° Aries.
func rays(n int, r1, r2 float64) string {
	var b strings.Builder
	for i := range n {
		a := dialAngle(float64(i) * 360 / float64(n))
		x1, y1 := polar(a, r1, dialCentre)
		x2, y2 := polar(a, r2, dialCentre)
		fmt.Fprintf(&b, "M%.1f %.1fL%.1f %.1f", x1, y1, x2, y2)
	}
	return b.String()
}

const dialCentre = 500.0

// dialAngle turns a longitude into an angle on the dial.
func dialAngle(lon float64) float64 { return 75 + lon }

func bodiesIn(p []model.Placement, sign int) []model.Body {
	var out []model.Body
	for _, x := range p {
		if x.Sign == sign {
			out = append(out, x.Body)
		}
	}
	return out
}

// cross is a square-and-cross wheel: radius r, half width h of the cross.
type cross struct{ centre, r, h float64 }

// spot is a place for one numeral, relative to the centre with y upward. scale
// is 1 at the normal size.
type spot struct{ x, y, scale float64 }

// Half the width and height of the ink of a Thai numeral, in font sizes. They are
// measured on ๑ to ๙ and ๐ in Noto Sans Thai at weight 600; ๗ is the widest and ๕
// the tallest. label puts the middle of the ink on the point it is given.
const (
	inkWidth  = 0.32
	inkHeight = 0.31
)

// signAt tells which sign (1-12) a point belongs to when it lies at least
// margin away from every line of the wheel, and 0 when it does not.
func (w cross) signAt(x, y, margin float64) int {
	ax, ay := math.Abs(x), math.Abs(y)
	if r := w.r - margin; r < 0 || x*x+y*y > r*r {
		return 0
	}
	switch {
	case ax < w.h-margin && ay > w.h+margin:
		if y > 0 {
			return 1
		}
		return 7
	case ay < w.h-margin && ax > w.h+margin:
		if x < 0 {
			return 4
		}
		return 10
	case ax > w.h+margin && ay > w.h+margin && math.Abs(ax-ay)/math.Sqrt2 > margin:
		upper := ay > ax
		switch {
		case x < 0 && y > 0:
			return pick(upper, 2, 3)
		case x < 0:
			return pick(upper, 6, 5)
		case y < 0:
			return pick(upper, 8, 9)
		default:
			return pick(upper, 12, 11)
		}
	}
	return 0
}

func pick(first bool, a, b int) int {
	if first {
		return a
	}
	return b
}

// spots finds room for the bodies of one sign, in rows read like text. It takes
// the largest size at which no numeral comes near a line or another numeral, and
// there the places closest to the middle of the cell. A sign cell is convex, so
// a box is inside it when its corners are.
func (w cross) spots(bodies []model.Body, sign int, size, gap float64) []spot {
	n := len(bodies)
	if n == 0 {
		return nil
	}
	mx, my := polar(90+float64(sign-1)*30, 0.7*w.r, 0)
	my = -my
	if (sign-1)%3 != 0 { // halfway between the cross and the diagonal
		far := 0.63 * w.r
		near := (w.h + far) / 2
		if math.Abs(mx) > math.Abs(my) {
			mx, my = math.Copysign(far, mx), math.Copysign(near, my)
		} else {
			mx, my = math.Copysign(near, mx), math.Copysign(far, my)
		}
	}
	// The box around the cell, and the step of the search.
	side := func(middle float64) (low, high float64) {
		switch {
		case middle > w.h:
			return w.h, w.r
		case middle < -w.h:
			return -w.r, -w.h
		}
		return -w.h, w.h
	}
	left, right := side(mx)
	bottom, top := side(my)
	step := w.r / 100
	air := 0.13 * gap // free space around every numeral, half a line width included
	for scale := 1.0; ; scale *= 0.95 {
		half := func(b model.Body) (x, y float64) {
			if b == model.Lagna { // a disc
				return gap * scale / 2, gap * scale / 2
			}
			return inkWidth * size * scale, inkHeight * size * scale
		}
		fits := func(b model.Body, x, y float64) bool {
			hx, hy := half(b)
			if b == model.Lagna {
				return w.signAt(x, y, hx+air) == sign
			}
			return w.signAt(x-hx, y-hy, air) == sign && w.signAt(x+hx, y-hy, air) == sign &&
				w.signAt(x-hx, y+hy, air) == sign && w.signAt(x+hx, y+hy, air) == sign
		}
		var best []spot
		bestCost := math.Inf(1)
		for _, rows := range rowSizes(n) {
			// Offsets of every numeral inside its row, and of the rows below the first.
			offsets, down := make([]float64, n), make([]float64, len(rows))
			first := 0
			tall := 0.0
			for r, count := range rows {
				x, h := 0.0, 0.0
				for i := first; i < first+count; i++ {
					hx, hy := half(bodies[i])
					if i > first {
						before, _ := half(bodies[i-1])
						x += max(gap*scale, before+hx+air)
					}
					offsets[i], h = x, max(h, hy)
				}
				for i := first; i < first+count; i++ {
					offsets[i] -= x / 2
				}
				if r > 0 {
					down[r] = down[r-1] + max(0.92*gap*scale, tall+h+air)
				}
				tall, first = h, first+count
			}
			for high := top; high-down[len(rows)-1] > bottom; high -= step {
				var at []spot
				cost := 0.0
				first := 0
				for r, count := range rows {
					y := high - down[r]
					row, rowCost := []spot(nil), math.Inf(1)
					for x := left; x < right; x += step {
						c := float64(count) * ((x-mx)*(x-mx) + (y-my)*(y-my))
						if c >= rowCost || cost+c >= bestCost {
							continue
						}
						inside := true
						for i := first; i < first+count && inside; i++ {
							inside = fits(bodies[i], x+offsets[i], y)
						}
						if !inside {
							continue
						}
						row, rowCost = row[:0], c
						for i := first; i < first+count; i++ {
							row = append(row, spot{x + offsets[i], y, scale})
						}
					}
					if row == nil {
						at = nil
						break
					}
					at, cost, first = append(at, row...), cost+rowCost, first+count
				}
				if at != nil && cost < bestCost {
					best, bestCost = at, cost
				}
			}
		}
		if best != nil {
			return best
		}
	}
}

// rowSizes lists the ways to set n numerals in rows of similar length.
func rowSizes(n int) [][]int {
	var out [][]int
	for rows := 1; rows <= min(n, 5); rows++ {
		short, more := n/rows, n%rows
		long := func(from int) []int { // the rows from this one on get one more
			r := make([]int, rows)
			for i := range r {
				r[i] = short
				if i >= from && i < from+more {
					r[i]++
				}
			}
			return r
		}
		out = append(out, long(0))
		if more > 0 {
			out = append(out, long(rows-more))
		}
	}
	// Triangles are wide at one end.
	return append(out, map[int][][]int{
		4: {{1, 3}, {3, 1}}, 5: {{1, 1, 3}, {3, 1, 1}, {4, 1}, {1, 4}}, 6: {{1, 2, 3}, {3, 2, 1}}, 7: {{4, 2, 1}, {1, 2, 4}},
		8: {{4, 3, 1}, {1, 3, 4}}, 9: {{4, 3, 2}, {2, 3, 4}}, 10: {{4, 3, 2, 1}, {1, 2, 3, 4}}, 11: {{5, 3, 2, 1}, {1, 2, 3, 5}},
	}[n]...)
}

// draw writes the lines and the numerals of a wheel. size is the font size that
// goes with gap.
func (w cross) draw(d *drawing, p []model.Placement, size, gap float64) {
	c, e, q := w.centre, math.Sqrt(w.r*w.r-w.h*w.h), w.r*math.Sqrt2/2
	d.circle(c, c, w.r, paper, ink, 2)
	var b strings.Builder
	for _, s := range []float64{-w.h, w.h} {
		fmt.Fprintf(&b, "M%.1f %.1fV%.1fM%.1f %.1fH%.1f", c+s, c-e, c+e, c-e, c+s, c+e)
	}
	for _, x := range []float64{-1, 1} {
		for _, y := range []float64{-1, 1} {
			fmt.Fprintf(&b, "M%.1f %.1fL%.1f %.1f", c+x*w.h, c+y*w.h, c+x*q, c+y*q)
		}
	}
	d.lines(b.String(), ink, 1.5)
	for sign := 1; sign <= 12; sign++ {
		bodies := bodiesIn(p, sign)
		for i, s := range w.spots(bodies, sign, size, gap) {
			x, y, f := c+s.x, c-s.y, size*s.scale
			if bodies[i] == model.Lagna {
				d.circle(x, y, gap*s.scale/2, red, "none", 0)
				d.label(chart.Numeral(model.Lagna), x, y+s.scale, f*0.72, 700, paper)
				continue
			}
			d.label(chart.Numeral(bodies[i]), x, y, f, 600, ink)
		}
	}
}

const svgOpen = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="%s" role="img" aria-label="%s" text-anchor="middle">`

// smallWheel is one wheel with the lotus border.
func smallWheel(name string, p []model.Placement) string {
	var d drawing
	d.add(svgOpen, "0 0 300 300", name)
	var b strings.Builder
	at := func(angle, r float64) string {
		x, y := polar(angle, r, 150)
		return fmt.Sprintf("%.1f %.1f", x, y)
	}
	for i := range 36 {
		a := float64(i) * 10
		fmt.Fprintf(&b, "M%sQ%s %sQ%s %s", at(a, 128), at(a+0.6, 137), at(a+5, 143), at(a+9.4, 137), at(a+10, 128))
		fmt.Fprintf(&b, "M%sL%sL%s", at(a+2.5, 128), at(a+5, 136), at(a+7.5, 128))
	}
	d.lines(b.String(), mute, 1.2)
	cross{150, 128, 27}.draw(&d, p, 21, 19)
	d.WriteString(`</svg>`)
	return d.String()
}

// smallTaksa is the square of the Taksa beside the small wheels. The planet of
// the birthday is black and กาลกิณี has a thick border, as in the large one.
func smallTaksa(t *model.Taksa) string {
	name := map[model.Body]string{}
	for _, p := range t.Places {
		name[p.Body] = p.Name
	}
	var d drawing
	d.add(svgOpen, "0 0 300 300", "ทักษา")
	const size, step = 84.0, 92.0
	for i, b := range taksaGrid {
		x, y := 150+step*float64(i%3-1), 150+step*float64(i/3-1)
		if b == "" {
			d.label("เกิด", x, y-11, 17, 400, mute)
			day := t.BirthDayName
			d.label(day, x, y+11, min(17, 150/float64(baseLength(day))), 600, ink)
			continue
		}
		fill, border, width, text := "none", mute, 1.2, ink
		if b == t.BirthBody {
			fill, border, text = ink, ink, paper
		} else if name[b] == "กาลกิณี" {
			border, width = ink, 3
		}
		d.add(`<rect x="%.1f" y="%.1f" width="%.1f" height="%.1f" rx="12" fill="%s" stroke="%s" stroke-width="%.1f"/>`,
			x-size/2, y-size/2, size, size, fill, border, width)
		d.label(chart.Numeral(b), x, y-10, 32, 600, text)
		d.label(name[b], x, y+24, 16, 400, text)
	}
	d.WriteString(`</svg>`)
	return d.String()
}

// dial is the large wheel. outer stands around the rings at its exact degrees,
// inner fills the wheel in the centre, and ring is written by sign on the ring
// between them. House names are counted from lagnaSign.
func dial(outer, inner, ring []model.Placement, lagnaSign int) string {
	const c = dialCentre
	var d drawing
	d.add(svgOpen, "-4 -26 1008 1052", "จักรราศีวิภาค")
	badges := spread(outer)
	// Lines first, then the names on white, then the rings over both.
	for _, b := range badges {
		x1, y1 := polar(dialAngle(b.lon), 382, c)
		x2, y2 := polar(dialAngle(b.lon), 398, c)
		x, y := polar(dialAngle(b.at), 474, c)
		d.lines(fmt.Sprintf("M%.1f %.1fL%.1f %.1fL%.1f %.1f", x1, y1, x2, y2, x, y), "#8e8e93", 1.5)
	}
	for sign := 1; sign <= 12; sign++ {
		x, y := polar(90+float64(sign-1)*30, 426, c)
		name, house := chart.SignName(sign), chart.HouseName((sign-lagnaSign+12)%12+1)
		w := 10.5*float64(max(baseLength(name)*20/16, baseLength(house))) + 6
		d.add(`<rect x="%.1f" y="%.1f" width="%.1f" height="50" rx="6" fill="%s"/>`, x-w/2, y-24, w, paper)
		d.label(name, x, y-10, 20, 700, ink)
		d.label(house, x, y+13, 16, 400, mute)
	}
	for _, r := range []float64{394, 382, 350, 272, 236} {
		d.circle(c, c, r, "none", line, 1.5)
	}
	d.lines(rays(360, 382, 388)+rays(72, 382, 394), mute, 1)
	d.lines(rays(108, 350, 382)+rays(27, 272, 350)+rays(36, 236, 272)+rays(12, 176, 236), line, 1.5)
	d.lines(rays(12, 382, 404), ink, 2.5)

	for i := range 108 { // lord of each navamsa
		d.arc(ringLords[i%12], dialAngle((float64(i)+0.5)*10/3), 366, 15, 400, mute)
	}
	for n := 1; n <= 27; n++ {
		a := dialAngle((float64(n) - 0.5) * 40 / 3)
		d.arc(chart.NakshatraName(n), a, 330, 14.5, 400, mute)
		d.arc(chart.RerkName(n), a, 300, 16, 600, ink)
	}
	for i := range 36 { // lord of each decanate: the 1st, 5th and 9th sign
		d.arc(ringLords[(i/3+i%3*4)%12], dialAngle(float64(i)*10+5), 254, 18, 500, ink)
	}
	for sign := 1; sign <= 12; sign++ {
		d.ringBodies(sign, bodiesIn(ring, sign))
	}
	cross{c, 176, 36}.draw(&d, inner, 31, 28)
	d.label("ราศี", c, c-11, 17, 500, ink)
	d.label("จักร", c, c+11, 17, 500, ink)

	for _, b := range badges {
		dotX, dotY := polar(dialAngle(b.lon), 382, c)
		d.circle(dotX, dotY, 5, ink, "none", 0)
		a := dialAngle(b.at)
		x, y := polar(a, 474, c)
		// The degrees stand outside the badge at the top and bottom of the dial
		// and under it at the sides, where there is no room for them.
		lx, ly := x, y+28
		if sin, cos := math.Sincos(a * math.Pi / 180); math.Abs(sin) > 0.5 {
			lx, ly = polar(a, 510+18*math.Abs(cos), c)
		}
		if b.body == model.Lagna {
			d.circle(x, y, 17, red, "none", 0)
			d.label(chart.Numeral(b.body), x, y+1, 17, 700, paper)
		} else {
			d.circle(x, y, 17, ink, "none", 0)
			d.label(chart.Numeral(b.body), x, y, 21, 700, paper)
		}
		d.label(b.text, lx, ly, 16, 500, ink)
	}
	d.WriteString(`</svg>`)
	return d.String()
}

// ringBodies writes the bodies of one sign between radius 176 and 236, in one
// row of up to four or in two rows.
func (d *drawing) ringBodies(sign int, bodies []model.Body) {
	rows, size := [][]model.Body{bodies}, 22.0
	radius := []float64{206}
	if len(bodies) > 4 {
		half := (len(bodies) + 1) / 2
		rows, size, radius = [][]model.Body{bodies[:half], bodies[half:]}, 17, []float64{220, 193}
	}
	for r, row := range rows {
		step := 8.0
		if len(row) > 3 {
			step = 27 / float64(len(row))
		}
		if len(row) > 5 {
			size = 15
		}
		for i, b := range row {
			a := 90 + float64(sign-1)*30 - (float64(i)-float64(len(row)-1)/2)*step
			if b == model.Lagna {
				d.arc(chart.Numeral(b), a, radius[r], size*0.85, 700, red)
			} else {
				d.arc(chart.Numeral(b), a, radius[r], size, 500, mute)
			}
		}
	}
}

// badge is a body around the dial: lon is where it stands, at where its badge is
// drawn, moved aside when others are close.
type badge struct {
	body    model.Body
	lon, at float64
	text    string
}

const badgeGap = 8.5 // degrees between two badges

func spread(p []model.Placement) []badge {
	out := make([]badge, len(p))
	for i, x := range p {
		out[i] = badge{x.Body, x.Longitude, x.Longitude, degrees(x.DegreeInSign)}
	}
	slices.SortStableFunc(out, func(a, b badge) int { return cmp.Compare(a.lon, b.lon) })
	for range 2000 {
		moved := false
		for i := range out {
			next, turn := i+1, 0.0
			if next == len(out) {
				next, turn = 0, 360
			}
			if next == i {
				break
			}
			if gap := out[next].at + turn - out[i].at; gap < badgeGap-0.01 {
				out[i].at -= (badgeGap - gap) / 2
				out[next].at += (badgeGap - gap) / 2
				moved = true
			}
		}
		if !moved {
			break
		}
	}
	return out
}

// baseLength counts the characters that take up width.
func baseLength(s string) int {
	n := 0
	for _, r := range s {
		if !joins(r) || r == 0x0E33 {
			n++
		}
	}
	return n
}
