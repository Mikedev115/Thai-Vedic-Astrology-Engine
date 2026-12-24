package chart

import (
	"errors"
	"slices"

	"aetoxastro/internal/model"
)

// Koota is one of the eight parts of the ashtakoota score. A and B are the class
// each person belongs to, in Thai, or "" where the koota has no classes.
type Koota struct {
	Key   string  `json:"key"`
	Name  string  `json:"name"`
	A     string  `json:"a"`
	B     string  `json:"b"`
	Score float64 `json:"score"`
	Max   float64 `json:"max"`
}

// Ashtakoota is the compatibility score of two charts, 0 to 36.
type Ashtakoota struct {
	Total  float64 `json:"total"`
	Max    float64 `json:"max"`
	Kootas []Koota `json:"kootas"` // always eight, in the traditional order
}

// Compatibility scores two charts from the sign and nakshatra of their D1 Moons.
// By tradition a is the groom and b the bride. Only varna depends on the order.
func Compatibility(a, b model.Chart) (Ashtakoota, error) {
	ma, err := moonOf(a)
	if err != nil {
		return Ashtakoota{}, err
	}
	mb, err := moonOf(b)
	if err != nil {
		return Ashtakoota{}, err
	}
	na, nb := nakshatraTraits[ma.Nakshatra-1], nakshatraTraits[mb.Nakshatra-1]
	va, vb := varnaOf(ma.Sign), varnaOf(mb.Sign)
	ga, gb := vashyaOf(ma), vashyaOf(mb)
	la, lb := kootaLords[ma.Sign-1], kootaLords[mb.Sign-1]

	r := Ashtakoota{Max: 36, Kootas: []Koota{
		{"varna", "วรรณะ", varnaNames[va], varnaNames[vb], points(va >= vb, 1), 1},
		{"vashya", "วัศยะ", vashyaNames[ga], vashyaNames[gb], vashyaScores[ga][gb], 2},
		{"tara", "ดารา", "", "", taraHalf(ma.Nakshatra, mb.Nakshatra) + taraHalf(mb.Nakshatra, ma.Nakshatra), 3},
		{"yoni", "โยนิ", yoniNames[na.yoni], yoniNames[nb.yoni], yoniScores[na.yoni][nb.yoni], 4},
		{"maitri", "มิตรภาพดาวเจ้าราศี", BodyName(la), BodyName(lb), maitri(la, lb), 5},
		{"gana", "คณะ", ganaNames[na.gana], ganaNames[nb.gana], ganaScores[na.gana][nb.gana], 6},
		{"bhakoot", "ภกูฏ", SignName(ma.Sign), SignName(mb.Sign), points(bhakootAgrees(ma.Sign, mb.Sign), 7), 7},
		{"nadi", "นาฑี", nadiNames[na.nadi], nadiNames[nb.nadi], points(na.nadi != nb.nadi, 8), 8},
	}}
	for _, k := range r.Kootas {
		r.Total += k.Score
	}
	return r, nil
}

func moonOf(c model.Chart) (model.Placement, error) {
	i := slices.IndexFunc(c.D1.Placements, func(p model.Placement) bool { return p.Body == model.Moon })
	if i < 0 {
		return model.Placement{}, errors.New("chart: compatibility needs the Moon in both charts")
	}
	m := c.D1.Placements[i]
	if m.Sign < 1 || m.Sign > 12 || m.Nakshatra < 1 || m.Nakshatra > 27 {
		return model.Placement{}, errors.New("chart: the Moon has no valid sign or nakshatra")
	}
	return m, nil
}

func points(ok bool, score float64) float64 {
	if ok {
		return score
	}
	return 0
}

// Varna by the element of the sign: water, fire, earth, air from high to low.
var varnaNames = [4]string{"ศูทร", "แพศย์", "กษัตริย์", "พราหมณ์"}

func varnaOf(sign int) int { return [4]int{2, 1, 0, 3}[(sign-1)%4] }

// Vashya groups. Sagittarius and Capricorn are split at 15°.
const (
	quadruped = iota
	human
	water
	wild
	insect
)

var vashyaNames = [5]string{"จตุบท", "มนุษย์", "สัตว์น้ำ", "สัตว์ป่า", "แมลง"}

func vashyaOf(m model.Placement) int {
	secondHalf := m.DegreeInSign >= 15
	switch m.Sign {
	case 1, 2:
		return quadruped
	case 9:
		if secondHalf {
			return quadruped
		}
		return human
	case 10:
		if secondHalf {
			return water
		}
		return quadruped
	case 4, 12:
		return water
	case 5:
		return wild
	case 8:
		return insect
	default: // 3, 6, 7, 11
		return human
	}
}

// vashyaScores is the table on astrotalk.com. onlinejyotish.com gives the same
// numbers except water-wild (1) and one direction of human-insect (0).
var vashyaScores = [5][5]float64{
	{2, 1, 1, 0, 1},
	{1, 2, 0.5, 0, 1},
	{1, 0.5, 2, 0, 1},
	{0, 0, 0, 2, 0},
	{1, 1, 1, 0, 2},
}

// taraHalf counts from one nakshatra to the other, both included. The remainder
// by 9 is unlucky when it is 1, 3, 5 or 7.
func taraHalf(from, to int) float64 {
	switch ((to-from+27)%27 + 1) % 9 {
	case 1, 3, 5, 7:
		return 0
	}
	return 1.5
}

var (
	ganaNames = [3]string{"เทวะ", "มนุษย์", "รากษส"}
	nadiNames = [3]string{"อาทิ", "มัธยะ", "อันตยะ"}
	yoniNames = [14]string{
		"ม้า", "ช้าง", "แกะ", "งู", "สุนัข", "แมว", "หนู",
		"วัว", "ควาย", "เสือ", "กวาง", "ลิง", "พังพอน", "สิงโต",
	}
)

var nakshatraTraits = [27]struct{ gana, yoni, nadi int }{
	{0, 0, 0}, {1, 1, 1}, {2, 2, 2}, {1, 3, 2}, {0, 3, 1}, {1, 4, 0}, {0, 5, 0}, {0, 2, 1}, {2, 5, 2},
	{2, 6, 2}, {1, 6, 1}, {1, 7, 0}, {0, 8, 0}, {2, 9, 1}, {0, 8, 2}, {2, 9, 2}, {0, 10, 1}, {2, 10, 0},
	{2, 4, 0}, {1, 11, 1}, {1, 12, 2}, {0, 11, 2}, {2, 13, 1}, {2, 0, 0}, {1, 13, 0}, {1, 7, 1}, {0, 1, 2},
}

// ganaScores: the sources disagree on which partner gets the better score in a
// mixed pair, so it stays symmetric as in the old app.
var ganaScores = [3][3]float64{{6, 5, 1}, {5, 6, 0}, {1, 0, 6}}

// yoniScores is the published table on aaps.space.
var yoniScores = [14][14]float64{
	{4, 2, 2, 3, 2, 2, 2, 1, 0, 1, 3, 3, 2, 1},
	{2, 4, 3, 3, 2, 2, 2, 2, 3, 1, 2, 3, 2, 0},
	{2, 3, 4, 2, 1, 2, 1, 3, 3, 1, 2, 0, 3, 1},
	{3, 3, 2, 4, 2, 1, 1, 1, 1, 2, 2, 2, 0, 2},
	{2, 2, 1, 2, 4, 2, 1, 2, 2, 1, 0, 2, 1, 1},
	{2, 2, 2, 1, 2, 4, 0, 2, 2, 1, 3, 3, 2, 1},
	{2, 2, 1, 1, 1, 0, 4, 2, 2, 2, 2, 2, 1, 2},
	{1, 2, 3, 1, 2, 2, 2, 4, 3, 0, 3, 2, 2, 1},
	{0, 3, 3, 1, 2, 2, 2, 3, 4, 1, 2, 2, 2, 1},
	{1, 1, 1, 2, 1, 1, 2, 0, 1, 4, 1, 1, 2, 1},
	{3, 2, 2, 2, 0, 3, 2, 3, 2, 1, 4, 2, 2, 1},
	{3, 3, 0, 2, 2, 3, 2, 2, 2, 1, 2, 4, 3, 2},
	{2, 2, 3, 0, 1, 2, 1, 2, 2, 2, 2, 3, 4, 2},
	{1, 0, 1, 2, 1, 1, 2, 1, 1, 1, 1, 2, 2, 4},
}

// kootaLords is the Indian rulership. Here Saturn, not Rahu, rules Aquarius,
// because the friendship table has no Rahu.
var kootaLords = [12]model.Body{
	model.Mars, model.Venus, model.Mercury, model.Moon, model.Sun, model.Mercury,
	model.Venus, model.Mars, model.Jupiter, model.Saturn, model.Saturn, model.Jupiter,
}

// Natural friendships (BPHS ch. 3). Whoever is in neither list is neutral.
var friendships = map[model.Body]struct{ friends, enemies []model.Body }{
	model.Sun:     {[]model.Body{model.Moon, model.Mars, model.Jupiter}, []model.Body{model.Venus, model.Saturn}},
	model.Moon:    {[]model.Body{model.Sun, model.Mercury}, nil},
	model.Mars:    {[]model.Body{model.Sun, model.Moon, model.Jupiter}, []model.Body{model.Mercury}},
	model.Mercury: {[]model.Body{model.Sun, model.Venus}, []model.Body{model.Moon}},
	model.Jupiter: {[]model.Body{model.Sun, model.Moon, model.Mars}, []model.Body{model.Mercury, model.Venus}},
	model.Venus:   {[]model.Body{model.Mercury, model.Saturn}, []model.Body{model.Sun, model.Moon}},
	model.Saturn:  {[]model.Body{model.Mercury, model.Venus}, []model.Body{model.Sun, model.Moon, model.Mars}},
}

// maitri scores the friendship of the two sign lords in both directions.
func maitri(a, b model.Body) float64 {
	if a == b {
		return 5
	}
	// Index: 0 enemy, 1 neutral, 2 friend.
	return [3][3]float64{
		{0, 0.5, 1},
		{0.5, 3, 4},
		{1, 4, 5},
	}[regard(a, b)][regard(b, a)]
}

func regard(from, to model.Body) int {
	f := friendships[from]
	switch {
	case slices.Contains(f.friends, to):
		return 2
	case slices.Contains(f.enemies, to):
		return 0
	}
	return 1
}

// bhakootAgrees is false when the signs are 2/12, 5/9 or 6/8 from each other.
func bhakootAgrees(a, b int) bool {
	switch houseOf(b, a) {
	case 2, 12, 5, 9, 6, 8:
		return false
	}
	return true
}
