package chart

import (
	"fmt"

	"aetoxastro/internal/model"
)

// The sentences here say which rule gave a body its mark, with the numbers the
// rule itself uses. They foretell nothing.

// DignityReason says why b holds the standard d in a sign.
func DignityReason(b model.Body, sign int, d string) string {
	name, in := BodyName(b), "ราศี"+SignName(sign)
	switch d {
	case Vargottama:
		return "อยู่" + in + "ทั้งในราศีจักรและนวางค์จักร"
	case MahaUj, MahaNij:
		// มหานิจ is reckoned from the same degree, in the sign opposite.
		plain := map[string]string{MahaUj: Uj, MahaNij: Nij}[d]
		return fmt.Sprintf("%sเป็น%sของ%s และอยู่ห่างจาก %g° ไม่เกิน %g°", in, plain, name, standards[b].ujDeg, deepOrb)
	case Moola:
		return fmt.Sprintf("อยู่ในช่วง %g° ถึง %g° ของ%s", moolas[b].from, moolas[b].to, in)
	}
	return in + "เป็น" + d + "ของ" + name
}

// CombustReason says how near to the Sun a combust body is.
func CombustReason(b model.Body, retrograde bool) string {
	return fmt.Sprintf("อยู่ห่างจากอาทิตย์ไม่เกิน %g°", combustOrb(b, retrograde))
}

// PoisonReason says which decanate of which sign makes the ตรียางค์พิษ of a real
// longitude, or "" when it stands in none.
func PoisonReason(lon float64) string {
	if Poison(lon) == "" {
		return ""
	}
	nav := locate(lon).nav
	part := nav % 9 / 3
	return fmt.Sprintf("อยู่ตรียางค์ที่ %d (%d° ถึง %d°) ของราศี%s", part+1, part*10, part*10+10, SignName(nav/9+1))
}
