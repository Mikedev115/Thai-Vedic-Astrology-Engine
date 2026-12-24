package chart

import (
	"fmt"
	"slices"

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

func (w *wheel) add(name string, good bool, house int, desc string, bodies ...model.Body) {
	w.yogas = append(w.yogas, model.Yoga{Name: name, Bodies: bodies, House: house, Good: good, Description: desc})
}

func (w *wheel) lord(house int) model.Body { return signLords[mod12(w.lagna+house-2)] }

// from counts the house of b starting from ref (1 = the same sign).
func (w *wheel) from(ref, b model.Body) int { return houseOf(w.sign[b], w.sign[ref]) }

func isKendra(house int) bool   { return house == 1 || house == 4 || house == 7 || house == 10 }
func isTrikona(house int) bool  { return house == 1 || house == 5 || house == 9 }
func isDusthana(house int) bool { return house == 6 || house == 8 || house == 12 }
func isUpachaya(house int) bool { return house == 3 || house == 6 || house == 10 || house == 11 }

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
	w.add("ตนุลัคน์สถิต"+HouseName(h), !isDusthana(h), h, tanuReadings[h-1], b)
}

// The four sign classes used by องค์เกณฑ์ and อุดมเกณฑ์. Sources agree on them:
// sanook.com/horoscope/86661, astroneemo.net zodiac-15, vrdee.com and
// punnapron2013.blogspot.com.
type signClass struct {
	ongName    string
	signs      []int
	ongHouse   int
	ongBodies  []model.Body
	udomHouses []int
	udomBodies []model.Body
}

var signClasses = []signClass{
	{
		"นระเกณฑ์", []int{3, 6, 7, 9, 11},
		1, []model.Body{model.Sun, model.Jupiter, model.Saturn},
		[]int{1, 3, 4, 7, 11}, []model.Body{model.Mercury, model.Jupiter, model.Venus},
	},
	{
		"อัมพุเกณฑ์", []int{4, 10, 12},
		4, []model.Body{model.Moon, model.Mercury, model.Jupiter, model.Venus},
		[]int{4, 5, 9}, []model.Body{model.Mars, model.Jupiter, model.Saturn, model.Rahu},
	},
	{
		"กีฏะเกณฑ์", []int{8},
		7, []model.Body{model.Mars, model.Rahu},
		[]int{3, 7, 9, 12}, []model.Body{model.Mars, model.Rahu},
	},
	{
		"ปัสวะเกณฑ์", []int{1, 2, 5},
		10, []model.Body{model.Sun, model.Moon, model.Mars, model.Jupiter},
		[]int{6, 10}, []model.Body{model.Sun, model.Moon, model.Mars, model.Venus},
	},
}

func (w *wheel) class() signClass {
	i := slices.IndexFunc(signClasses, func(c signClass) bool { return slices.Contains(c.signs, w.lagna) })
	return signClasses[i]
}

func (w *wheel) ongKane() {
	c := w.class()
	for _, b := range c.ongBodies {
		if h := w.house[b]; h == c.ongHouse {
			w.add(c.ongName, true, h, fmt.Sprintf("%sเป็นองค์เกณฑ์ในภพ%s ส่งเสริมยศ เกียรติ และความก้าวหน้า", BodyName(b), HouseName(h)), b)
		}
	}
}

func (w *wheel) udomKane() {
	c := w.class()
	for _, b := range c.udomBodies {
		if h := w.house[b]; slices.Contains(c.udomHouses, h) {
			w.add("อุดมเกณฑ์", true, h, fmt.Sprintf("%sเป็นอุดมเกณฑ์ในภพ%s ส่งเสริมความอุดมสมบูรณ์", BodyName(b), HouseName(h)), b)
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
		if isKendra(h) && (rules(r.b, s) || isExalted(r.b, s)) {
			w.add(r.name, true, h, fmt.Sprintf("ปัญจมหาบุรุษโยค: %sเป็นเกษตรหรืออุจจ์ในภพ%s", BodyName(r.b), HouseName(h)), r.b)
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
			switch {
			case a == b:
				w.add("ราชาโยค", true, ha, fmt.Sprintf("%s เป็นทั้งเจ้าเรือนตรีโกณ%sและเจ้าเรือนเกณฑ์%s", BodyName(a), HouseName(t), HouseName(k)), a)
			case ha == hb || (ha == k && hb == t):
				w.add("ราชาโยค", true, ha, fmt.Sprintf("%s เจ้าเรือนตรีโกณ สัมพันธ์กับ%s เจ้าเรือนเกณฑ์", BodyName(a), BodyName(b)), a, b)
			default:
				continue
			}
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
		w.add("ธนะโยค", true, ha, "เจ้าเรือนกดุมภะสัมพันธ์กับเจ้าเรือนลาภะ ส่งเสริมรายได้และการสะสมทรัพย์", a, b)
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
			w.add("เกษตรสลับเรือน", good, h1, fmt.Sprintf("%sกับ%sสลับเรือนกันระหว่างภพ%sและภพ%s",
				BodyName(a), BodyName(b), HouseName(h1), HouseName(h2)), a, b)
		}
	}
}

// viparita: the lord of house 6, 8 or 12 stands in any of those houses, its own
// included (Phaladeepika ch. 6: Harsha, Sarala, Vimala).
func (w *wheel) viparita() {
	for _, h := range []int{6, 8, 12} {
		b := w.lord(h)
		if at := w.house[b]; isDusthana(at) {
			w.add("วิปรีตราชาโยค", true, at, fmt.Sprintf("%s เจ้าเรือน%s สถิตภพ%s ร้ายกลายเป็นดี", BodyName(b), HouseName(h), HouseName(at)), b)
		}
	}
}

// neechaBhanga: a debilitated planet whose dispositor and exaltation-sign lord
// are both in a kendra from the lagna or the Moon (Phaladeepika ch. 7). It is an
// Indian rule, so it covers the seven planets and not Rahu.
func (w *wheel) neechaBhanga() {
	strong := func(b model.Body) bool { return isKendra(w.house[b]) || isKendra(w.from(model.Moon, b)) }
	for _, b := range model.Planets[:7] {
		s := w.sign[b]
		if !isDebilitated(b, s) {
			continue
		}
		dispositor, ujLord := signLords[s-1], signLords[opposite(s)-1]
		if strong(dispositor) && strong(ujLord) {
			w.add("นิจภังคราชาโยค", true, w.house[b], fmt.Sprintf("%sเป็นนิจ แต่เจ้าเรือนนิจและเจ้าเรือนอุจจ์อยู่ในเกณฑ์จากลัคนาหรือจันทร์ จึงพ้นนิจ", BodyName(b)), b)
		}
	}
}

// gajaKesari: Jupiter in a kendra from the Moon.
func (w *wheel) gajaKesari() {
	if isKendra(w.from(model.Moon, model.Jupiter)) {
		w.add("คชเกสรีโยค", true, w.house[model.Jupiter], "พฤหัสบดีอยู่ในเกณฑ์จากจันทร์ ส่งเสริมสติปัญญาและชื่อเสียง", model.Moon, model.Jupiter)
	}
}

// chandraMangala: the Moon and Mars together.
func (w *wheel) chandraMangala() {
	if w.from(model.Moon, model.Mars) == 1 {
		w.add("จันทรมังคลโยค", true, w.house[model.Moon], "จันทร์กุมอังคาร ส่งเสริมการเงินและแรงผลักดัน", model.Moon, model.Mars)
	}
}

var benefics = []model.Body{model.Mercury, model.Jupiter, model.Venus}

// adhi: Mercury, Jupiter or Venus in the 6th, 7th or 8th from the Moon. Each of
// them counts by itself, as in the owner's standard.
func (w *wheel) adhi() {
	for _, b := range benefics {
		if h := w.from(model.Moon, b); h >= 6 && h <= 8 {
			w.add("อธิโยค", true, w.house[b], fmt.Sprintf("%sอยู่ที่ %d จากจันทร์ ส่งเสริมตำแหน่งและผู้สนับสนุน", BodyName(b), h), b)
		}
	}
}

// vasumati: Mercury, Jupiter or Venus in house 3, 6, 10 or 11. Each of them
// counts by itself, as in the owner's standard.
func (w *wheel) vasumati() {
	for _, b := range benefics {
		if h := w.house[b]; isUpachaya(h) {
			w.add("วสุมาติโยค", true, h, fmt.Sprintf("%sอยู่ในภพอุปจัย ส่งเสริมฐานะ", BodyName(b)), b)
		}
	}
}

// kemadruma: none of Mars, Mercury, Jupiter, Venus and Saturn is in the 2nd or
// 12th from the Moon, nor in a kendra from it. The Sun and the nodes do not
// count (BPHS ch. 37; Phaladeepika ch. 6 for the cancelling kendra).
func (w *wheel) kemadruma() {
	for _, b := range []model.Body{model.Mars, model.Mercury, model.Jupiter, model.Venus, model.Saturn} {
		if h := w.from(model.Moon, b); h == 2 || h == 12 || isKendra(h) {
			return
		}
	}
	w.add("เกมทรุมโยค", false, w.house[model.Moon], "จันทร์โดดเดี่ยว ไม่มีดาวขนาบหรืออยู่ในเกณฑ์จากจันทร์ ควรดูแลจิตใจ", model.Moon)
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
			w.add(name, false, r.house, fmt.Sprintf("%sสถิตภพ%s ควรระวังเรื่องของภพนี้ บางตำราให้ผลเฉพาะเมื่อตรงกับดาววันเกิด", BodyName(r.b), HouseName(r.house)), r.b)
		}
	}
	if w.from(model.Rahu, model.Moon) == 11 {
		w.add(name, false, w.house[model.Moon], "จันทร์เป็น 11 แก่ราหู ควรระวังเรื่องเงินและการถูกเอาเปรียบ", model.Moon, model.Rahu)
	}
}
