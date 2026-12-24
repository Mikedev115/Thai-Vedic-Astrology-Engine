package chart

import (
	"errors"
	"fmt"

	"aetoxastro/internal/model"
)

// Rule is one Thai rule of ดวงสมพงศ์, checked on two charts. A rule that is not
// met says nothing: the sources tell only what is good.
type Rule struct {
	Key      string `json:"key"`
	Name     string `json:"name"`
	Division string `json:"division"` // d1 or d9, the wheel it is read on
	A        string `json:"a"`        // what the rule looks at in each chart
	B        string `json:"b"`
	Relation string `json:"relation"` // how the two stand to each other, "" when there is nothing to name
	Met      bool   `json:"met"`
	Text     string `json:"text"` // the meaning, "" unless met
}

// Compatibility checks two charts against the Thai rules, always all five in the
// same order. There is no total, because no source gives one. The sources are in
// docs/calculation-chart.md. The texts call a and b คนที่ 1 and คนที่ 2.
func Compatibility(a, b model.Chart) ([]Rule, error) {
	pa, err := partnerOf(a)
	if err != nil {
		return nil, err
	}
	pb, err := partnerOf(b)
	if err != nil {
		return nil, err
	}
	return []Rule{
		lagnaRule(pa, pb), moonRule(pa, pb),
		lordRule("lord", "ตนุลัคน์ร่วมลัคนา", "ตนุลัคน์", 1, pa, pb,
			"คนที่ 2 รักคนที่ 1 มาก", "คนที่ 1 รักคนที่ 2 มาก", "เป็นคู่แท้ รักใคร่ปรองดองกันจนแก่เฒ่า"),
		lordRule("wealth", "กดุมภะร่วมลัคนา", "เจ้าเรือนกดุมภะ", 2, pa, pb,
			"คนที่ 2 ควรเป็นผู้เก็บรักษาทรัพย์", "คนที่ 1 ควรเป็นผู้เก็บรักษาทรัพย์", "ช่วยกันเก็บรักษาทรัพย์ มั่งคั่งยั่งยืน"),
		navamsaRule(pa, pb),
	}, nil
}

// partner is what the rules need of one chart.
type partner struct {
	lagna, moon int                // signs in D1
	navamsa     int                // of the Moon, 0-107 from 0° Aries
	signs       map[model.Body]int // in D1
}

func partnerOf(c model.Chart) (partner, error) {
	p := partner{lagna: c.D1.LagnaSign, signs: map[model.Body]int{}}
	if p.lagna < 1 || p.lagna > 12 {
		return partner{}, fmt.Errorf("chart: %d is not a lagna sign", p.lagna)
	}
	for _, x := range c.D1.Placements {
		if x.Sign < 1 || x.Sign > 12 {
			return partner{}, fmt.Errorf("chart: %s has no sign", x.Body)
		}
		p.signs[x.Body] = x.Sign
		if x.Body == model.Moon {
			if x.Nakshatra < 1 || x.Nakshatra > 27 || x.Pada < 1 || x.Pada > 4 {
				return partner{}, errors.New("chart: the Moon has no valid nakshatra or pada")
			}
			p.moon, p.navamsa = x.Sign, (x.Nakshatra-1)*4+x.Pada-1
		}
	}
	if p.moon == 0 {
		return partner{}, errors.New("chart: compatibility needs the Moon in both charts")
	}
	for _, house := range []int{1, 2} {
		if lord := p.lord(house); p.signs[lord] == 0 {
			return partner{}, fmt.Errorf("chart: %s has no sign", lord)
		}
	}
	return p, nil
}

// lord is the one ruler of a house from the lagna; Rahu for Aquarius, as in ตนุเศษ.
func (p partner) lord(house int) model.Body { return signLords[mod12(p.lagna+house-2)] }

// relation names how two signs stand to each other. Both ends are counted, so
// the sign itself is 1.
func relation(a, b int) string {
	switch n := houseOf(b, a); n {
	case 1:
		return "ร่วมราศี"
	case 7:
		return "เล็งกัน เป็น 7 แก่กัน"
	default:
		return fmt.Sprintf("เป็น %d และ %d แก่กัน", n, houseOf(a, b))
	}
}

func lagnaRule(a, b partner) Rule {
	r := Rule{Key: "lagna", Name: "ลัคนาสมพงศ์", Division: "d1",
		A: SignName(a.lagna), B: SignName(b.lagna), Relation: relation(a.lagna, b.lagna)}
	switch houseOf(b.lagna, a.lagna) {
	case 3, 5, 7, 9, 11:
		r.Met, r.Text = true, "อยู่ด้วยกันมีความสุข"
	}
	return r
}

// moonRule leaves out 3, 4 and 5, where the only source tells man and woman apart
// and is not clear.
func moonRule(a, b partner) Rule {
	r := Rule{Key: "moon", Name: "จันทร์สมพงศ์", Division: "d1",
		A: SignName(a.moon), B: SignName(b.moon), Relation: relation(a.moon, b.moon)}
	switch houseOf(b.moon, a.moon) {
	case 1, 6, 8:
		r.Met, r.Text = true, "อยู่ด้วยกันดี"
	case 7:
		r.Met, r.Text = true, "อยู่ด้วยกันดีมาก"
	}
	return r
}

// lordRule looks for the lord of a house of each chart in the lagna sign of the
// other one.
func lordRule(key, name, lord string, house int, a, b partner, first, second, both string) Rule {
	la, lb := a.lord(house), b.lord(house)
	at := func(p partner, l model.Body) string { return BodyName(l) + " อยู่" + SignName(p.signs[l]) }
	r := Rule{Key: key, Name: name, Division: "d1", A: at(a, la), B: at(b, lb)}
	ab, ba := a.signs[la] == b.lagna, b.signs[lb] == a.lagna
	r.Met = ab || ba
	switch {
	case ab && ba:
		r.Relation, r.Text = lord+"ร่วมลัคนาของกันและกัน", both
	case ab:
		r.Relation, r.Text = lord+"ของคนที่ 1 ร่วมลัคนาของคนที่ 2", first
	case ba:
		r.Relation, r.Text = lord+"ของคนที่ 2 ร่วมลัคนาของคนที่ 1", second
	}
	return r
}

// navamsaRule wants the Moons in one sign, one nakshatra and one navamsa. One of
// the 108 navamsas lies in a single sign and nakshatra, so it decides alone.
func navamsaRule(a, b partner) Rule {
	r := Rule{Key: "moonNavamsa", Name: "จันทร์ร่วมนวางค์", Division: "d9",
		A: SignName(a.navamsa%12 + 1), B: SignName(b.navamsa%12 + 1)}
	if a.navamsa == b.navamsa {
		r.Met, r.Relation, r.Text = true, "ร่วมราศี ร่วมฤกษ์ และร่วมนวางค์", "อยู่ด้วยกันประเสริฐนัก"
	}
	return r
}
