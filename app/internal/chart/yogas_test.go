package chart

import (
	"slices"
	"testing"

	"aetoxastro/internal/model"
)

// signs puts every body in the middle of a sign. By default no two bodies share
// a sign except by chance; tests override what matters.
func wheelOf(lagna int, over map[model.Body]int) []model.Yoga {
	signs := map[model.Body]int{
		model.Sun: 1, model.Moon: 1, model.Mars: 1, model.Mercury: 1, model.Jupiter: 1,
		model.Venus: 1, model.Saturn: 1, model.Rahu: 1, model.Ketu: 1, model.Uranus: 1,
	}
	for b, s := range over {
		signs[b] = s
	}
	p := []model.Placement{{Position: model.Position{Body: model.Lagna}, Sign: lagna, House: 1}}
	for _, b := range model.Planets {
		p = append(p, model.Placement{Position: model.Position{Body: b}, Sign: signs[b], House: houseOf(signs[b], lagna)})
	}
	return findYogas(lagna, p)
}

func count(y []model.Yoga, name string, bodies ...model.Body) int {
	n := 0
	for _, x := range y {
		if x.Name == name && (len(bodies) == 0 || slices.Equal(x.Bodies, bodies)) {
			n++
		}
	}
	return n
}

type signsOf = map[model.Body]int

func TestYogaRules(t *testing.T) {
	const (
		sun, moon, mars, mer  = model.Sun, model.Moon, model.Mars, model.Mercury
		jup, ven, sat, rahu   = model.Jupiter, model.Venus, model.Saturn, model.Rahu
		neecha, pintu, kemada = "นิจภังคราชาโยค", "พินทุบาทว์", "เกมทรุมโยค"
	)
	for _, c := range []struct {
		name   string
		lagna  int
		signs  signsOf
		yoga   string
		bodies []model.Body
		want   int
	}{
		{"nara needs house 1", 3, signsOf{jup: 3}, "นระเกณฑ์", []model.Body{jup}, 1},
		{"nara not Rahu", 3, signsOf{rahu: 3}, "นระเกณฑ์", []model.Body{rahu}, 0},
		{"Capricorn is amphu", 10, signsOf{jup: 1}, "อัมพุเกณฑ์", []model.Body{jup}, 1},
		{"Scorpio is keeta only", 8, signsOf{moon: 11}, "อัมพุเกณฑ์", nil, 0},
		{"keeta Rahu 7th", 8, signsOf{rahu: 2}, "กีฏะเกณฑ์", []model.Body{rahu}, 1},
		{"keeta not Saturn", 8, signsOf{sat: 2}, "กีฏะเกณฑ์", []model.Body{sat}, 0},
		{"pasava Mars 10th", 5, signsOf{mars: 2}, "ปัสวะเกณฑ์", []model.Body{mars}, 1},
		{"pasava not Venus", 5, signsOf{ven: 2}, "ปัสวะเกณฑ์", []model.Body{ven}, 0},
		{"udom nara Venus 11th", 3, signsOf{ven: 1}, "อุดมเกณฑ์", []model.Body{ven}, 1},
		{"udom nara not 5th", 3, signsOf{ven: 7}, "อุดมเกณฑ์", []model.Body{ven}, 0},
		{"udom amphu Rahu 9th", 4, signsOf{rahu: 12}, "อุดมเกณฑ์", []model.Body{rahu}, 1},
		{"udom keeta Mars 12th", 8, signsOf{mars: 7}, "อุดมเกณฑ์", []model.Body{mars}, 1},
		{"udom pasava Sun 6th", 1, signsOf{sun: 6}, "อุดมเกณฑ์", []model.Body{sun}, 1},

		{"Mars exalted 10th", 1, signsOf{mars: 10}, "รุจกโยค", nil, 1},
		{"Mars exalted 9th", 2, signsOf{mars: 10}, "รุจกโยค", nil, 0},
		{"Jupiter own 1st", 9, signsOf{jup: 9}, "หังสโยค", nil, 1},
		{"Saturn in the sign it shares", 11, signsOf{sat: 11}, "ศศโยค", nil, 1},
		{"Saturn exalted", 7, signsOf{sat: 7}, "ศศโยค", nil, 1},

		// Aries lagna: lord 5 Sun, lord 10 Saturn.
		{"raja together in 10", 1, signsOf{sun: 10, sat: 10}, "ราชาโยค", []model.Body{sun, sat}, 1},
		{"raja together in 3", 1, signsOf{sun: 3, sat: 3}, "ราชาโยค", []model.Body{sun, sat}, 1},
		{"raja apart", 1, signsOf{sun: 3, sat: 4}, "ราชาโยค", []model.Body{sun, sat}, 0},
		{"raja alone, lord 1 and 4", 9, signsOf{jup: 11}, "ราชาโยค", []model.Body{jup}, 1},
		{"raja alone, lord 5 and 10", 4, signsOf{mars: 6}, "ราชาโยค", []model.Body{mars}, 1},
		{"raja not for the lagna alone", 1, signsOf{}, "ราชาโยค", []model.Body{mars}, 0},
		{"raja by exchange", 1, signsOf{sun: 10, sat: 5}, "ราชาโยค", []model.Body{sun, sat}, 1},

		// Aries lagna: lord 2 Venus, lord 11 Rahu.
		{"dhana together", 1, signsOf{ven: 6, rahu: 6}, "ธนะโยค", nil, 1},
		{"dhana exchange", 1, signsOf{ven: 11, rahu: 2}, "ธนะโยค", nil, 1},
		{"dhana apart", 1, signsOf{ven: 10, rahu: 9}, "ธนะโยค", nil, 0},
		{"dhana one planet rules both", 5, signsOf{}, "ธนะโยค", nil, 0},

		{"viparita 8th lord in 6th", 1, signsOf{mars: 6}, "วิปรีตราชาโยค", []model.Body{mars}, 1},
		{"viparita not in 5th", 1, signsOf{mars: 5}, "วิปรีตราชาโยค", []model.Body{mars}, 0},

		// Sun debilitated in Libra: Venus rules Libra, Mars rules Aries.
		{"neecha both", 2, signsOf{sun: 7, ven: 5, mars: 8, moon: 3}, neecha, []model.Body{sun}, 1},
		{"neecha one only", 2, signsOf{sun: 7, ven: 5, mars: 7, moon: 3}, neecha, []model.Body{sun}, 0},
		{"neecha from Moon", 2, signsOf{sun: 7, ven: 3, mars: 6, moon: 3}, neecha, []model.Body{sun}, 1},
		{"in kendra is not enough", 4, signsOf{sun: 7, ven: 5, mars: 6, moon: 3}, neecha, []model.Body{sun}, 0},

		{"gaja 4th from Moon", 1, signsOf{moon: 5, jup: 8}, "คชเกสรีโยค", nil, 1},
		{"gaja 5th from Moon", 1, signsOf{moon: 5, jup: 9}, "คชเกสรีโยค", nil, 0},
		{"chandra mangala", 1, signsOf{moon: 5, mars: 5}, "จันทรมังคลโยค", nil, 1},
		{"adhi for each", 1, signsOf{moon: 1, mer: 6, jup: 7, ven: 8}, "อธิโยค", nil, 3},
		{"adhi for one", 1, signsOf{moon: 1, mer: 5, jup: 9, ven: 7}, "อธิโยค", []model.Body{ven}, 1},
		{"adhi for none", 1, signsOf{moon: 1, mer: 5, jup: 9, ven: 9}, "อธิโยค", nil, 0},
		{"vasumati for each", 1, signsOf{moon: 9, mer: 3, jup: 6, ven: 11}, "วสุมาติโยค", nil, 3},
		{"vasumati for one", 1, signsOf{mer: 2, jup: 11, ven: 7}, "วสุมาติโยค", []model.Body{jup}, 1},
		{"vasumati not from Moon", 12, signsOf{moon: 1, mer: 3, jup: 6, ven: 11}, "วสุมาติโยค", nil, 0},

		{"kemadruma ignores Sun and nodes", 1, signsOf{moon: 1, sun: 2, rahu: 12, mars: 3, mer: 3, jup: 5, ven: 6, sat: 8}, kemada, nil, 1},
		{"kemadruma cancelled by kendra", 1, signsOf{moon: 1, mars: 3, mer: 3, jup: 7, ven: 6, sat: 8}, kemada, nil, 0},
		{"kemadruma cancelled by 12th", 1, signsOf{moon: 1, mars: 12, mer: 3, jup: 5, ven: 6, sat: 8}, kemada, nil, 0},

		{"pintubat Saturn 7th", 1, signsOf{sat: 7}, pintu, []model.Body{sat}, 1},
		{"pintubat not Venus 7th", 1, signsOf{ven: 7}, pintu, []model.Body{ven}, 0},
		{"pintubat Mercury 9th", 1, signsOf{mer: 9}, pintu, []model.Body{mer}, 1},
		{"pintubat not Mars 4th", 1, signsOf{mars: 4}, pintu, []model.Body{mars}, 0},
		{"pintubat Moon 11 from Rahu", 1, signsOf{rahu: 3, moon: 1}, pintu, []model.Body{moon, rahu}, 1},
	} {
		if got := count(wheelOf(c.lagna, c.signs), c.yoga, c.bodies...); got != c.want {
			t.Errorf("%s: %s found %d times, want %d", c.name, c.yoga, got, c.want)
		}
	}
}

// Bug: every exchange was reported twice, once for each planet.
func TestExchangeIsReportedOnce(t *testing.T) {
	// Aries lagna: Sun (lord 5) in Cancer (4), Moon (lord 4) in Leo (5).
	y := wheelOf(1, signsOf{model.Sun: 4, model.Moon: 5})
	if n := count(y, "เกษตรสลับเรือน"); n != 1 {
		t.Fatalf("reported %d times", n)
	}
	i := slices.IndexFunc(y, func(x model.Yoga) bool { return x.Name == "เกษตรสลับเรือน" })
	if !slices.Equal(y[i].Bodies, []model.Body{model.Moon, model.Sun}) || y[i].House != 4 || !y[i].Good {
		t.Errorf("got %+v", y[i])
	}
	// Mercury (lord 6) with Mars (lord 1): house 6 makes it unfavourable.
	y = wheelOf(1, signsOf{model.Mercury: 1, model.Mars: 6})
	i = slices.IndexFunc(y, func(x model.Yoga) bool { return x.Name == "เกษตรสลับเรือน" })
	if i < 0 || y[i].Good {
		t.Errorf("exchange with house 6: %+v", y)
	}
}

// Bug: the lagna lord is both a kendra and a trikona lord, and the old rule
// matched it with itself, so every chart had a raja yoga. One planet alone makes
// it only when it rules two different houses.
func TestRajaIsReportedOnce(t *testing.T) {
	for lagna := 1; lagna <= 12; lagna++ {
		for mars := 1; mars <= 12; mars++ {
			seen := map[[2]model.Body]bool{}
			for _, y := range wheelOf(lagna, signsOf{model.Mars: mars, model.Sun: mars%12 + 1}) {
				if y.Name != "ราชาโยค" {
					continue
				}
				a, b := y.Bodies[0], y.Bodies[len(y.Bodies)-1]
				alone := len(y.Bodies) == 1 && len(lordships(a, lagna)) < 2
				if alone || seen[[2]model.Body{a, b}] || seen[[2]model.Body{b, a}] {
					t.Fatalf("lagna %d: %v", lagna, y.Bodies)
				}
				seen[[2]model.Body{a, b}] = true
			}
		}
	}
}

func TestYogaFields(t *testing.T) {
	for lagna := 1; lagna <= 12; lagna++ {
		for s := 1; s <= 12; s++ {
			y := wheelOf(lagna, signsOf{model.Moon: s, model.Jupiter: opposite(s), model.Saturn: s%12 + 1})
			tanu := 0
			for _, x := range y {
				if x.Name == "" || x.Description == "" || x.Effect == "" || len(x.Reasons) == 0 || x.Lords == nil || x.With == nil ||
					len(x.Bodies) == 0 || x.House < 1 || x.House > 12 {
					t.Fatalf("incomplete yoga %+v", x)
				}
				if x.Bodies[0] == SignLord(lagna) && x.Description == tanuReadings[x.House-1] {
					tanu++
				}
			}
			if tanu != 1 {
				t.Fatalf("lagna %d: %d readings of the lagna lord", lagna, tanu)
			}
		}
	}
}
