package chart

// The three kinds of ตรียางค์พิษ.
const (
	PoisonNaga   = "พิษนาค"   // in the 1st decanate, 0-10°
	PoisonGaruda = "พิษครุฑ"  // in the 2nd decanate, 10-20°
	PoisonDog    = "พิษสุนัข" // in the 3rd decanate, 20-30°
)

var poisonKinds = [3]string{PoisonNaga, PoisonGaruda, PoisonDog}

// poisonDecanates holds the one poison decanate (0-2) of each sign from Aries.
// The decanate alone decides the kind. See docs/calculation-chart.md.
var poisonDecanates = [12]int{0, 1, 2, 2, 1, 0, 1, 2, 0, 2, 1, 0}

// Poison names the ตรียางค์พิษ a longitude (0 <= lon < 360) stands in, or ""
// when it stands in none. It needs the real longitude, as in D1: those of D3 and
// D9 are stretched and have no decanates of their own.
func Poison(lon float64) string {
	nav := locate(lon).nav
	if part := nav % 9 / 3; part == poisonDecanates[nav/9] {
		return poisonKinds[part]
	}
	return ""
}
