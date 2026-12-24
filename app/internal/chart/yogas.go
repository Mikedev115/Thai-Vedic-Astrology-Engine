package chart

import (
	"fmt"
	"slices"
	"strings"

	"aetoxastro/internal/model"
)

// wheel is one division as the yoga rules see it: the sign and house of every
// body and the lord of every house. All ten planets are always present, because
// Build refuses anything less.
type wheel struct {
	lagna int
	sign  map[model.Body]int
	house map[model.Body]int
	yogas []model.Yoga
}

// findYogas applies each rule below to one wheel. Houses are Whole Sign, so
// "together" always means in the same sign.
func findYogas(lagnaSign int, p []model.Placement) []model.Yoga {
	w := &wheel{
		lagna: lagnaSign,
		sign:  map[model.Body]int{},
		house: map[model.Body]int{},
		yogas: []model.Yoga{},
	}
	for _, x := range p {
		w.sign[x.Body], w.house[x.Body] = x.Sign, x.House
	}
	w.tanuLord()
	w.ongKane()
	w.udomKane()
	w.mahapurusha()
	w.raja()
	w.dhana()
	w.exchange()
	w.viparita()
	w.neechaBhanga()
	w.gajaKesari()
	w.chandraMangala()
	w.adhi()
	w.vasumati()
	w.kemadruma()
	w.pintubat()
	return w.yogas
}

func (w *wheel) add(y model.Yoga) {
	if y.Lords == nil {
		y.Lords = []int{}
	}
	if y.With == nil {
		y.With = []model.Body{}
	}
	w.yogas = append(w.yogas, y)
}

func (w *wheel) lord(house int) model.Body { return signLords[mod12(w.lagna+house-2)] }

// from counts the house of b starting from ref (1 = the same sign).
func (w *wheel) from(ref, b model.Body) int { return houseOf(w.sign[b], w.sign[ref]) }

func isKendra(house int) bool   { return house == 1 || house == 4 || house == 7 || house == 10 }
func isTrikona(house int) bool  { return house == 1 || house == 5 || house == 9 }
func isDusthana(house int) bool { return house == 6 || house == 8 || house == 12 }
func isUpachaya(house int) bool { return house == 3 || house == 6 || house == 10 || house == 11 }

// The words of the reasons. A house is named with its number, because the rules
// count and the tables name.
func inHouse(h int) string { return fmt.Sprintf("เรือน%s (%d)", HouseName(h), h) }

func stands(b model.Body, h int) string { return BodyName(b) + "อยู่" + inHouse(h) }

func (w *wheel) lagnaIn() string {
	return "ลัคนาอยู่ราศี" + SignName(w.lagna)
}

func numbers(n []int) string { return strings.Trim(fmt.Sprint(n), "[]") }

func names(bodies []model.Body) string {
	out := make([]string, len(bodies))
	for i, b := range bodies {
		out[i] = BodyName(b)
	}
	return strings.Join(out, " ")
}

// rulerOf says which houses b is the lord of, "เรือนปัตนิ (7) และเรือนกัมมะ (10)".
func rulerOf(b model.Body, houses []int) string {
	out := make([]string, len(houses))
	for i, h := range houses {
		out[i] = inHouse(h)
	}
	return BodyName(b) + "เป็นเจ้า" + strings.Join(out, " และ")
}

// ruled lists the houses of one kind that have b as their lord.
func (w *wheel) ruled(b model.Body, kind func(int) bool) []int {
	var out []int
	for h := 1; h <= 12; h++ {
		if kind(h) && w.lord(h) == b {
			out = append(out, h)
		}
	}
	return out
}

var tanuReadings = [12]string{
	"มีความเชื่อมั่นในตัวเองสูง พึ่งพาตัวเองได้ดี",
	"ชีวิตมุ่งเน้นเรื่องการสร้างฐานะและการเงิน",
	"เข้าสังคมเก่ง มีเพื่อนฝูงมาก หรือเดินทางติดต่อบ่อย",
	"ชีวิตผูกพันกับครอบครัว บ้าน และการวางรากฐาน",
	"ชีวิตเกี่ยวข้องกับการเริ่มต้นใหม่ ความรัก บุตร หรือบริวาร",
	"ชีวิตต้องต่อสู้หรือมีอุปสรรคให้แก้ไขบ่อยครั้ง",
	"ชีวิตผูกพันกับคู่ครอง หุ้นส่วน หรือการติดต่อกับผู้อื่น",
	"ชีวิตเปลี่ยนแปลงบ่อย หรือทำงานทางไกลและต่างถิ่น",
	"มีวาสนาดี ผู้ใหญ่เมตตา หรือสนใจธรรมะและความรู้ชั้นสูง",
	"มุ่งมั่นเรื่องการงาน ความรับผิดชอบ และความสำเร็จในอาชีพ",
	"มีโชคลาภ เพื่อนฝูงและสังคมนำสิ่งดีมาให้",
	"มักทำงานเบื้องหลัง เก็บตัว และมีโลกส่วนตัวสูง",
}

// tanuLord reads the house of the lagna lord (ตนุลัคน์). It is a placement, not
// a combination, so every wheel has exactly one.
func (w *wheel) tanuLord() {
	b := w.lord(1)
	h := w.house[b]
	w.add(model.Yoga{
		Name: "ตนุลัคน์สถิต" + HouseName(h), Bodies: []model.Body{b}, House: h, Good: !isDusthana(h), Thai: true,
		Description: tanuReadings[h-1], Effect: tanuReadings[h-1],
		Reasons: []string{w.lagnaIn() + " เจ้าเรือนคือ" + BodyName(b), stands(b, h)},
		Lords:   []int{1}, With: []model.Body{model.Lagna},
	})
}

// The four sign classes used by องค์เกณฑ์ and อุดมเกณฑ์. Sources agree on them:
// sanook.com/horoscope/86661, astroneemo.net zodiac-15, vrdee.com and
// punnapron2013.blogspot.com.
type signClass struct {
	name       string
	ongName    string
	signs      []int
	ongHouse   int
	ongBodies  []model.Body
	udomHouses []int
	udomBodies []model.Body
}

var signClasses = []signClass{
	{
		"นระ", "นระเกณฑ์", []int{3, 6, 7, 9, 11},
		1, []model.Body{model.Sun, model.Jupiter, model.Saturn},
		[]int{1, 3, 4, 7, 11}, []model.Body{model.Mercury, model.Jupiter, model.Venus},
	},
	{
		"อัมพุ", "อัมพุเกณฑ์", []int{4, 10, 12},
		4, []model.Body{model.Moon, model.Mercury, model.Jupiter, model.Venus},
		[]int{4, 5, 9}, []model.Body{model.Mars, model.Jupiter, model.Saturn, model.Rahu},
	},
	{
		"กีฏะ", "กีฏะเกณฑ์", []int{8},
		7, []model.Body{model.Mars, model.Rahu},
		[]int{3, 7, 9, 12}, []model.Body{model.Mars, model.Rahu},
	},
	{
		"ปัสวะ", "ปัสวะเกณฑ์", []int{1, 2, 5},
		10, []model.Body{model.Sun, model.Moon, model.Mars, model.Jupiter},
		[]int{6, 10}, []model.Body{model.Sun, model.Moon, model.Mars, model.Venus},
	},
}

func (w *wheel) class() signClass {
	i := slices.IndexFunc(signClasses, func(c signClass) bool { return slices.Contains(c.signs, w.lagna) })
	return signClasses[i]
}

// kane adds one body of องค์เกณฑ์ or อุดมเกณฑ์. bodies and houses are the row of
// the table that it was found in.
func (w *wheel) kane(name string, b model.Body, desc, effect string, bodies []model.Body, houses []int) {
	h, c := w.house[b], w.class().name
	w.add(model.Yoga{
		Name: name, Bodies: []model.Body{b}, House: h, Good: true, Thai: true, Description: desc, Effect: effect,
		Reasons: []string{
			w.lagnaIn() + " จัดเป็น" + c,
			fmt.Sprintf("%sใช้ %s เมื่ออยู่เรือน %s", c, names(bodies), numbers(houses)),
			stands(b, h),
		},
		With: []model.Body{model.Lagna},
	})
}

func (w *wheel) ongKane() {
	c := w.class()
	for _, b := range c.ongBodies {
		if h := w.house[b]; h == c.ongHouse {
			const effect = "ส่งเสริมยศ เกียรติ และความก้าวหน้า"
			w.kane(c.ongName, b, fmt.Sprintf("%sเป็นองค์เกณฑ์ในภพ%s %s", BodyName(b), HouseName(h), effect), effect, c.ongBodies, []int{c.ongHouse})
		}
	}
}

func (w *wheel) udomKane() {
	c := w.class()
	for _, b := range c.udomBodies {
		if h := w.house[b]; slices.Contains(c.udomHouses, h) {
			const effect = "ส่งเสริมความอุดมสมบูรณ์"
			w.kane("อุดมเกณฑ์", b, fmt.Sprintf("%sเป็นอุดมเกณฑ์ในภพ%s %s", BodyName(b), HouseName(h), effect), effect, c.udomBodies, c.udomHouses)
		}
	}
}

// mahapurusha: Mars, Mercury, Jupiter, Venus or Saturn in its own or exaltation
// sign and in house 1, 4, 7 or 10 (Phaladeepika ch. 6; ipipek.blogspot.com).
func (w *wheel) mahapurusha() {
	for _, r := range []struct {
		b    model.Body
		name string
	}{
		{model.Mars, "รุจกโยค"}, {model.Mercury, "ภัทรโยค"}, {model.Jupiter, "หังสโยค"},
		{model.Venus, "มาลวยโยค"}, {model.Saturn, "ศศโยค"},
	} {
		h, s := w.house[r.b], w.sign[r.b]
		var held []string
		if rules(r.b, s) {
			held = append(held, "เกษตร")
		}
		if isExalted(r.b, s) {
			held = append(held, "อุจจ์")
		}
		if isKendra(h) && len(held) > 0 {
			w.add(model.Yoga{
				Name: r.name, Bodies: []model.Body{r.b}, House: h, Good: true,
				Description: fmt.Sprintf("ปัญจมหาบุรุษโยค: %sเป็นเกษตรหรืออุจจ์ในภพ%s", BodyName(r.b), HouseName(h)),
				Effect:      "ปัญจมหาบุรุษโยคของ" + BodyName(r.b),
				Reasons: []string{
					fmt.Sprintf("%sเป็น%sในราศี%s", BodyName(r.b), strings.Join(held, "และ"), SignName(s)),
					stands(r.b, h) + " ซึ่งเป็นเรือนเกณฑ์ 1 4 7 10",
				},
			})
		}
	}
}

// raja: the lord of a trikona (1, 5, 9) and the lord of a kendra (1, 4, 7, 10)
// are together in any house, or exchange those houses (BPHS ch. 34). One planet
// that rules a trikona and another house that is a kendra makes the yoga alone.
// The lagna is both, so its lord needs a second house. Each pair is reported once.
func (w *wheel) raja() {
	type pair [2]model.Body
	seen := map[pair]bool{}
	for _, t := range []int{1, 5, 9} {
		for _, k := range []int{1, 4, 7, 10} {
			a, b := w.lord(t), w.lord(k)
			if t == k || seen[pair{a, b}] || seen[pair{b, a}] {
				continue
			}
			ha, hb := w.house[a], w.house[b]
			y := model.Yoga{
				Name: "ราชาโยค", Bodies: []model.Body{a, b}, House: ha, Good: true,
				Description: fmt.Sprintf("%s เจ้าเรือนตรีโกณ สัมพันธ์กับ%s เจ้าเรือนเกณฑ์", BodyName(a), BodyName(b)),
				Effect:      "เจ้าเรือนตรีโกณสัมพันธ์กับเจ้าเรือนเกณฑ์",
			}
			ts, ks := []int{t}, []int{k}
			var last string
			switch {
			case a == b:
				y.Bodies = []model.Body{a}
				y.Description = fmt.Sprintf("%s เป็นทั้งเจ้าเรือนตรีโกณ%sและเจ้าเรือนเกณฑ์%s", BodyName(a), HouseName(t), HouseName(k))
				last = "ดาวดวงเดียวเป็นทั้งสองฝ่าย และ" + stands(a, ha)
			case ha == hb:
				// Every house counts here, not only the pair that was met first.
				ts, ks = w.ruled(a, isTrikona), w.ruled(b, isKendra)
				last = "ทั้งสองดวงอยู่ร่วมกันใน" + inHouse(ha)
			case ha == k && hb == t:
				last = "ทั้งสองดวงสลับเรือนกัน"
			default:
				continue
			}
			y.Reasons = []string{rulerOf(a, ts) + " ฝ่ายตรีโกณ", rulerOf(b, ks) + " ฝ่ายเกณฑ์", last}
			y.Lords = append(ts, ks...)
			w.add(y)
			seen[pair{a, b}] = true
		}
	}
}

// dhana: the lords of houses 2 and 11, two different planets, are together or
// exchange houses.
func (w *wheel) dhana() {
	a, b := w.lord(2), w.lord(11)
	if a == b {
		return
	}
	if ha, hb := w.house[a], w.house[b]; ha == hb || (ha == 11 && hb == 2) {
		last := "ทั้งสองดวงสลับเรือนกัน"
		if ha == hb {
			last = "ทั้งสองดวงอยู่ร่วมกันใน" + inHouse(ha)
		}
		const effect = "ส่งเสริมรายได้และการสะสมทรัพย์"
		w.add(model.Yoga{
			Name: "ธนะโยค", Bodies: []model.Body{a, b}, House: ha, Good: true,
			Description: "เจ้าเรือนกดุมภะสัมพันธ์กับเจ้าเรือนลาภะ " + effect, Effect: effect,
			Reasons: []string{rulerOf(a, []int{2}), rulerOf(b, []int{11}), last},
			Lords:   []int{2, 11},
		})
	}
}

// exchange: the lords of two houses stand in each other's house. Each pair of
// houses is looked at once. An exchange with house 6, 8 or 12 is the unfavourable
// kind (dainya, Phaladeepika ch. 6).
func (w *wheel) exchange() {
	for h1 := 1; h1 <= 12; h1++ {
		for h2 := h1 + 1; h2 <= 12; h2++ {
			a, b := w.lord(h1), w.lord(h2)
			if a == b || w.house[a] != h2 || w.house[b] != h1 {
				continue
			}
			good := !isDusthana(h1) && !isDusthana(h2)
			reasons := []string{
				rulerOf(a, []int{h1}) + " ไปอยู่" + inHouse(h2),
				rulerOf(b, []int{h2}) + " ไปอยู่" + inHouse(h1),
			}
			if !good {
				reasons = append(reasons, "มีเรือน 6 8 หรือ 12 เกี่ยวข้อง จึงควรระวัง")
			}
			w.add(model.Yoga{
				Name: "เกษตรสลับเรือน", Bodies: []model.Body{a, b}, House: h1, Good: good,
				Description: fmt.Sprintf("%sกับ%sสลับเรือนกันระหว่างภพ%sและภพ%s", BodyName(a), BodyName(b), HouseName(h1), HouseName(h2)),
				Effect:      "เจ้าเรือนสองเรือนสลับที่กัน", Reasons: reasons, Lords: []int{h1, h2},
			})
		}
	}
}

// viparita: the lord of house 6, 8 or 12 stands in any of those houses, its own
// included (Phaladeepika ch. 6: Harsha, Sarala, Vimala).
func (w *wheel) viparita() {
	for _, h := range []int{6, 8, 12} {
		b := w.lord(h)
		if at := w.house[b]; isDusthana(at) {
			const effect = "ร้ายกลายเป็นดี"
			w.add(model.Yoga{
				Name: "วิปรีตราชาโยค", Bodies: []model.Body{b}, House: at, Good: true,
				Description: fmt.Sprintf("%s เจ้าเรือน%s สถิตภพ%s %s", BodyName(b), HouseName(h), HouseName(at), effect), Effect: effect,
				Reasons: []string{rulerOf(b, []int{h}) + " ซึ่งเป็นเรือนร้าย 6 8 12", stands(b, at) + " ซึ่งเป็นเรือนร้ายเช่นกัน"},
				Lords:   []int{h},
			})
		}
	}
}

// neechaBhanga: a debilitated planet whose dispositor and exaltation-sign lord
// are both in a kendra from the lagna or the Moon (Phaladeepika ch. 7). It is an
// Indian rule, so it covers the seven planets and not Rahu.
func (w *wheel) neechaBhanga() {
	// from is the body that b stands in a kendra of, "" when there is none.
	from := func(b model.Body) model.Body {
		switch {
		case isKendra(w.house[b]):
			return model.Lagna
		case isKendra(w.from(model.Moon, b)):
			return model.Moon
		}
		return ""
	}
	reason := func(b model.Body, what string) string {
		ref, n := from(b), w.house[b]
		if ref == model.Moon {
			n = w.from(model.Moon, b)
		}
		return fmt.Sprintf("%s เจ้าเรือน%s อยู่ที่ %d จาก%s เข้าเกณฑ์ 1 4 7 10", BodyName(b), what, n, BodyName(ref))
	}
	for _, b := range model.Planets[:7] {
		s := w.sign[b]
		if !isDebilitated(b, s) {
			continue
		}
		dispositor, ujLord := signLords[s-1], signLords[opposite(s)-1]
		if from(dispositor) == "" || from(ujLord) == "" {
			continue
		}
		with := []model.Body{}
		for _, x := range []model.Body{dispositor, ujLord, from(dispositor), from(ujLord)} {
			if x != b && !slices.Contains(with, x) {
				with = append(with, x)
			}
		}
		w.add(model.Yoga{
			Name: "นิจภังคราชาโยค", Bodies: []model.Body{b}, House: w.house[b], Good: true,
			Description: fmt.Sprintf("%sเป็นนิจ แต่เจ้าเรือนนิจและเจ้าเรือนอุจจ์อยู่ในเกณฑ์จากลัคนาหรือจันทร์ จึงพ้นนิจ", BodyName(b)),
			Effect:      "ดาวนิจที่พ้นนิจ",
			Reasons: []string{
				fmt.Sprintf("%sเป็นนิจในราศี%s", BodyName(b), SignName(s)),
				reason(dispositor, "นิจ"), reason(ujLord, "อุจจ์"),
			},
			With: with,
		})
	}
}

func countFrom(b model.Body) string {
	return "นับราศีที่" + BodyName(b) + "อยู่เป็น 1"
}

// gajaKesari: Jupiter in a kendra from the Moon.
func (w *wheel) gajaKesari() {
	if isKendra(w.from(model.Moon, model.Jupiter)) {
		const effect = "ส่งเสริมสติปัญญาและชื่อเสียง"
		w.add(model.Yoga{
			Name: "คชเกสรีโยค", Bodies: []model.Body{model.Moon, model.Jupiter}, House: w.house[model.Jupiter], Good: true,
			Description: "พฤหัสบดีอยู่ในเกณฑ์จากจันทร์ " + effect, Effect: effect,
			Reasons: []string{countFrom(model.Moon), fmt.Sprintf("พฤหัสบดีอยู่ที่ %d จากจันทร์ เข้าเกณฑ์ 1 4 7 10", w.from(model.Moon, model.Jupiter))},
		})
	}
}

// chandraMangala: the Moon and Mars together.
func (w *wheel) chandraMangala() {
	if w.from(model.Moon, model.Mars) == 1 {
		const effect = "ส่งเสริมการเงินและแรงผลักดัน"
		h := w.house[model.Moon]
		w.add(model.Yoga{
			Name: "จันทรมังคลโยค", Bodies: []model.Body{model.Moon, model.Mars}, House: h, Good: true,
			Description: "จันทร์กุมอังคาร " + effect, Effect: effect,
			Reasons: []string{"จันทร์และอังคารอยู่ร่วมกันใน" + inHouse(h)},
		})
	}
}

var benefics = []model.Body{model.Mercury, model.Jupiter, model.Venus}

// adhi: Mercury, Jupiter or Venus in the 6th, 7th or 8th from the Moon. Each of
// them counts by itself, as in the owner's standard.
func (w *wheel) adhi() {
	for _, b := range benefics {
		if h := w.from(model.Moon, b); h >= 6 && h <= 8 {
			const effect = "ส่งเสริมตำแหน่งและผู้สนับสนุน"
			at := fmt.Sprintf("%sอยู่ที่ %d จากจันทร์ ", BodyName(b), h)
			w.add(model.Yoga{
				Name: "อธิโยค", Bodies: []model.Body{b}, House: w.house[b], Good: true, Description: at + effect, Effect: effect,
				Reasons: []string{"ใช้ " + names(benefics) + " ดวงใดดวงหนึ่ง", countFrom(model.Moon), at + "เข้าเกณฑ์ 6 7 8"},
				With:    []model.Body{model.Moon},
			})
		}
	}
}

// vasumati: Mercury, Jupiter or Venus in house 3, 6, 10 or 11. Each of them
// counts by itself, as in the owner's standard.
func (w *wheel) vasumati() {
	for _, b := range benefics {
		if h := w.house[b]; isUpachaya(h) {
			const effect = "ส่งเสริมฐานะ"
			w.add(model.Yoga{
				Name: "วสุมาติโยค", Bodies: []model.Body{b}, House: h, Good: true,
				Description: BodyName(b) + "อยู่ในภพอุปจัย " + effect, Effect: effect,
				Reasons: []string{"ใช้ " + names(benefics) + " ดวงใดดวงหนึ่ง", stands(b, h) + " ซึ่งเป็นเรือนอุปจัย 3 6 10 11"},
			})
		}
	}
}

// kemadruma: none of Mars, Mercury, Jupiter, Venus and Saturn is in the 2nd or
// 12th from the Moon, nor in a kendra from it. The Sun and the nodes do not
// count (BPHS ch. 37; Phaladeepika ch. 6 for the cancelling kendra).
func (w *wheel) kemadruma() {
	company := []model.Body{model.Mars, model.Mercury, model.Jupiter, model.Venus, model.Saturn}
	for _, b := range company {
		if h := w.from(model.Moon, b); h == 2 || h == 12 || isKendra(h) {
			return
		}
	}
	w.add(model.Yoga{
		Name: "เกมทรุมโยค", Bodies: []model.Body{model.Moon}, House: w.house[model.Moon],
		Description: "จันทร์โดดเดี่ยว ไม่มีดาวขนาบหรืออยู่ในเกณฑ์จากจันทร์ ควรดูแลจิตใจ",
		Effect:      "จันทร์โดดเดี่ยว ควรดูแลจิตใจ",
		Reasons: []string{
			"ดูจาก " + names(company),
			"ไม่มีดวงใดอยู่ที่ 2 หรือ 12 จากจันทร์",
			"ไม่มีดวงใดอยู่ที่ 1 4 7 10 จากจันทร์",
		},
	})
}

// pintubat (พินทุบาทว์): fixed houses from the lagna taken from two Thai verses,
// as given by vrdee.com and zodietcwise.blogspot.com. They also name Venus in 7,
// which the owner's standard does not count.
func (w *wheel) pintubat() {
	const name = "พินทุบาทว์"
	for _, r := range []struct {
		b     model.Body
		house int
	}{
		{model.Sun, 5}, {model.Mars, 5}, {model.Saturn, 5}, {model.Mercury, 9},
		{model.Moon, 8}, {model.Jupiter, 8},
		{model.Saturn, 7}, {model.Rahu, 7}, {model.Mars, 8}, {model.Rahu, 8},
	} {
		if w.house[r.b] == r.house {
			const note = "บางตำราให้ผลเฉพาะเมื่อตรงกับดาววันเกิด"
			w.add(model.Yoga{
				Name: name, Bodies: []model.Body{r.b}, House: r.house, Thai: true,
				Description: fmt.Sprintf("%sสถิตภพ%s ควรระวังเรื่องของภพนี้ %s", BodyName(r.b), HouseName(r.house), note),
				Effect:      "ควรระวังเรื่องของเรือนที่ดาวอยู่",
				Reasons:     []string{stands(r.b, r.house), "กลอนพินทุบาทว์ให้ระวัง" + BodyName(r.b) + "ในเรือนนี้"},
				Note:        note, With: []model.Body{model.Lagna},
			})
		}
	}
	if w.from(model.Rahu, model.Moon) == 11 {
		const effect = "ควรระวังเรื่องเงินและการถูกเอาเปรียบ"
		w.add(model.Yoga{
			Name: name, Bodies: []model.Body{model.Moon, model.Rahu}, House: w.house[model.Moon], Thai: true,
			Description: "จันทร์เป็น 11 แก่ราหู " + effect, Effect: effect,
			Reasons: []string{countFrom(model.Rahu), "จันทร์อยู่ที่ 11 จากราหู"},
		})
	}
}
