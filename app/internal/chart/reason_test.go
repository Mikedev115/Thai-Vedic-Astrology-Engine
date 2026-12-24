package chart

import (
	"slices"
	"testing"

	"aetoxastro/internal/model"
)

func TestReasonsUseTheNumbersOfTheRules(t *testing.T) {
	for _, c := range []struct{ got, want string }{
		{DignityReason(model.Saturn, 1, MahaNij), "ราศีเมษเป็นนิจของเสาร์ และอยู่ห่างจาก 20° ไม่เกิน 1°"},
		{DignityReason(model.Moon, 2, MahaUj), "ราศีพฤษภเป็นอุจจ์ของจันทร์ และอยู่ห่างจาก 3° ไม่เกิน 1°"},
		{DignityReason(model.Moon, 2, Moola), "อยู่ในช่วง 4° ถึง 30° ของราศีพฤษภ"},
		{DignityReason(model.Mercury, 4, Vargottama), "อยู่ราศีกรกฎทั้งในราศีจักรและนวางค์จักร"},
		{CombustReason(model.Mercury, false), "อยู่ห่างจากอาทิตย์ไม่เกิน 14°"},
		{CombustReason(model.Mercury, true), "อยู่ห่างจากอาทิตย์ไม่เกิน 12°"},
		{PoisonReason(120 + 15), "อยู่ตรียางค์ที่ 2 (10° ถึง 20°) ของราศีสิงห์"},
		{PoisonReason(120 + 5), ""},
	} {
		if c.got != c.want {
			t.Errorf("got  %s\nwant %s", c.got, c.want)
		}
	}
}

func TestYogaReasons(t *testing.T) {
	const (
		sun, moon, mars, mer = model.Sun, model.Moon, model.Mars, model.Mercury
		jup, ven, sat, rahu  = model.Jupiter, model.Venus, model.Saturn, model.Rahu
	)
	for _, c := range []struct {
		lagna   int
		signs   signsOf
		yoga    string
		bodies  []model.Body
		reasons []string
		lords   []int
		with    []model.Body
	}{
		{8, signsOf{rahu: 4}, "อุดมเกณฑ์", []model.Body{rahu},
			[]string{"ลัคนาอยู่ราศีพิจิก จัดเป็นกีฏะ", "กีฏะใช้ อังคาร ราหู เมื่ออยู่เรือน 3 7 9 12", "ราหูอยู่เรือนศุภะ (9)"},
			[]int{}, []model.Body{model.Lagna}},
		{12, signsOf{mer: 6}, "ภัทรโยค", []model.Body{mer},
			[]string{"พุธเป็นเกษตรและอุจจ์ในราศีกันย์", "พุธอยู่เรือนปัตนิ (7) ซึ่งเป็นเรือนเกณฑ์ 1 4 7 10"},
			[]int{}, []model.Body{}},
		// Mercury rules two kendras for Sagittarius, and both are told.
		{9, signsOf{sun: 4, mer: 4}, "ราชาโยค", []model.Body{sun, mer},
			[]string{"อาทิตย์เป็นเจ้าเรือนศุภะ (9) ฝ่ายตรีโกณ", "พุธเป็นเจ้าเรือนปัตนิ (7) และเรือนกัมมะ (10) ฝ่ายเกณฑ์", "ทั้งสองดวงอยู่ร่วมกันในเรือนมรณะ (8)"},
			[]int{9, 7, 10}, []model.Body{}},
		{1, signsOf{sun: 10, sat: 5}, "ราชาโยค", []model.Body{sun, sat},
			[]string{"อาทิตย์เป็นเจ้าเรือนปุตตะ (5) ฝ่ายตรีโกณ", "เสาร์เป็นเจ้าเรือนกัมมะ (10) ฝ่ายเกณฑ์", "ทั้งสองดวงสลับเรือนกัน"},
			[]int{5, 10}, []model.Body{}},
		{9, signsOf{jup: 7}, "ราชาโยค", []model.Body{jup},
			[]string{"พฤหัสบดีเป็นเจ้าเรือนตนุ (1) ฝ่ายตรีโกณ", "พฤหัสบดีเป็นเจ้าเรือนพันธุ (4) ฝ่ายเกณฑ์", "ดาวดวงเดียวเป็นทั้งสองฝ่าย และพฤหัสบดีอยู่เรือนลาภะ (11)"},
			[]int{1, 4}, []model.Body{}},
		{1, signsOf{mer: 1, mars: 6}, "เกษตรสลับเรือน", []model.Body{mars, mer},
			[]string{"อังคารเป็นเจ้าเรือนตนุ (1) ไปอยู่เรือนอริ (6)", "พุธเป็นเจ้าเรือนอริ (6) ไปอยู่เรือนตนุ (1)", "มีเรือน 6 8 หรือ 12 เกี่ยวข้อง จึงควรระวัง"},
			[]int{1, 6}, []model.Body{}},
		// Venus counts from the Moon, Mars from the lagna.
		{2, signsOf{sun: 7, ven: 3, mars: 8, moon: 3}, "นิจภังคราชาโยค", []model.Body{sun},
			[]string{"อาทิตย์เป็นนิจในราศีตุลย์", "ศุกร์ เจ้าเรือนนิจ อยู่ที่ 1 จากจันทร์ เข้าเกณฑ์ 1 4 7 10", "อังคาร เจ้าเรือนอุจจ์ อยู่ที่ 7 จากลัคนา เข้าเกณฑ์ 1 4 7 10"},
			[]int{}, []model.Body{ven, mars, moon, model.Lagna}},
		{1, signsOf{moon: 5, jup: 8}, "คชเกสรีโยค", []model.Body{moon, jup},
			[]string{"นับราศีที่จันทร์อยู่เป็น 1", "พฤหัสบดีอยู่ที่ 4 จากจันทร์ เข้าเกณฑ์ 1 4 7 10"},
			[]int{}, []model.Body{}},
		{1, signsOf{rahu: 3, moon: 1}, "พินทุบาทว์", []model.Body{moon, rahu},
			[]string{"นับราศีที่ราหูอยู่เป็น 1", "จันทร์อยู่ที่ 11 จากราหู"},
			[]int{}, []model.Body{}},
	} {
		y := wheelOf(c.lagna, c.signs)
		i := slices.IndexFunc(y, func(x model.Yoga) bool { return x.Name == c.yoga && slices.Equal(x.Bodies, c.bodies) })
		if i < 0 {
			t.Errorf("%s was not found", c.yoga)
			continue
		}
		if !slices.Equal(y[i].Reasons, c.reasons) || !slices.Equal(y[i].Lords, c.lords) || !slices.Equal(y[i].With, c.with) {
			t.Errorf("%s: got %q lords %v with %v", c.yoga, y[i].Reasons, y[i].Lords, y[i].With)
		}
	}
}
