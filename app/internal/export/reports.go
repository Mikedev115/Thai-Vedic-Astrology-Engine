package export

import (
	"fmt"
	"math"
	"slices"
	"strings"
	"time"

	"aetoxastro/internal/chart"
	"aetoxastro/internal/model"
)

const (
	titleLength = 120 // characters of a name in the main heading
	headLength  = 24  // characters of a name in a table head or caption
)

func (r Natal) fileBase() string { return "ดวงกำเนิด " + clean(r.Chart.Birth.Name) }

func (r Natal) document() (document, error) {
	c, o := r.Chart, r.Options
	if err := prepare(o, c); err != nil {
		return document{}, err
	}
	at, err := localMoment(c)
	if err != nil {
		return document{}, err
	}
	d := document{
		Kind:  "ดวงกำเนิด",
		Title: shorten(personName(c.Birth), titleLength),
		Lead:  longDate(at) + " เวลา " + clock(at),
	}
	if o.has(SectionBasicInfo) {
		facts, err := personFacts(c)
		if err != nil {
			return document{}, err
		}
		// The heading already says these, and the first page should have room
		// for the dial.
		facts = without(facts, "วันเกิด", "เวลาเกิด")
		if d.Title == personName(c.Birth) {
			facts = without(facts, "ชื่อ")
		}
		d.add(section{Blocks: []block{{Facts: facts}}})
	}
	if o.has(SectionWheels) {
		d.add(section{Blocks: []block{
			{Figures: []figure{{SVG: dial(c.D1.Placements, c.D1.Placements, c.D9.Placements, c.D1.LagnaSign), Class: "large",
				Caption: "จักรราศีวิภาค วงกลางคือราศีจักร วงถัดมาคือนวางค์"}}},
			{Figures: []figure{
				{SVG: smallWheel("ราศีจักร", c.D1.Placements), Caption: "ราศีจักร"},
				{SVG: smallWheel("นวางค์จักร", c.D9.Placements), Caption: "นวางค์จักร"},
				{SVG: smallWheel("ตรียางค์จักร", c.D3.Placements), Caption: "ตรียางค์จักร"},
			}},
			{Reading: wheelReading([]string{"ราศีจักร", "นวางค์จักร", "ตรียางค์จักร"},
				c.D1.Placements, c.D9.Placements, c.D3.Placements)},
		}})
	}
	if o.has(SectionPlanetTable) {
		d.add(tableSection("ตำแหน่งดาว", "", natalTable(c, o), ""))
		d.add(tableSection("ดาวในแต่ละจักร", "", wheelTables(c), ""))
		d.add(tableSection("ภพและเจ้าเรือน", "", houseTable(c), ""))
	}
	if o.has(SectionYogas) {
		t := table{Class: "yogas", Head: []string{"โยค", "ดาว", "ภพ", "ผล", "คำอธิบาย"}}
		for _, y := range c.D1.Yogas {
			t.add(text(y.Name), list(bodyNames(y.Bodies)), text(chart.HouseName(y.House)), text(effect(y)), text(y.Description))
		}
		s := tableSection("โยคและเกณฑ์", "", t, "ไม่พบโยคในดวงนี้")
		s.addTable(otherYogas(c))
		d.add(s)
	}
	if o.has(SectionAspects) {
		s := tableSection("มุมสัมพันธ์", "", aspectTable("ดาว", "กับดาว", c.D1.Aspects), "ไม่มีดาวทำมุมกันในระยะที่กำหนด")
		s.addTable(otherAspects(c))
		d.add(s)
	}
	if o.has(SectionDasha) {
		s, err := dashaSection(c, o.now())
		if err != nil {
			return document{}, err
		}
		d.add(s)
	}
	if o.has(SectionTaksa) {
		s, err := taksaSection(c, o.now())
		if err != nil {
			return document{}, err
		}
		d.add(s)
		if c.Taksa != nil {
			if s, err = lifeSection(c, o.now()); err != nil {
				return document{}, err
			}
			d.add(s)
		}
	}
	return d, nil
}

func (r Compatibility) fileBase() string {
	return "ดวงสมพงษ์ " + shorten(clean(r.A.Birth.Name), 40) + " กับ " + shorten(clean(r.B.Birth.Name), 40)
}

func (r Compatibility) document() (document, error) {
	o := r.Options
	if err := prepare(o, r.A, r.B); err != nil {
		return document{}, err
	}
	a, b := shorten(personName(r.A.Birth), headLength), shorten(personName(r.B.Birth), headLength)
	if a == b { // two people with one name must stay apart
		a, b = a+" (1)", b+" (2)"
	}
	d := document{
		Kind:  "ดวงสมพงษ์",
		Title: shorten(personName(r.A.Birth), titleLength/2) + " กับ " + shorten(personName(r.B.Birth), titleLength/2),
	}
	if len(r.Score.Kootas) > 0 && o.has(SectionScore) {
		d.Lead = fmt.Sprintf("คะแนนสมพงษ์ %s จาก %s", number(r.Score.Total), number(r.Score.Max))
	}
	if o.has(SectionBasicInfo) {
		fa, err := personFacts(r.A)
		if err != nil {
			return document{}, err
		}
		fb, err := personFacts(r.B)
		if err != nil {
			return document{}, err
		}
		t := table{Class: "pair", Head: []string{"", a, b}}
		for i := range fa {
			if i < len(fb) && fa[i].Name == fb[i].Name {
				t.add(text(fa[i].Name), text(fa[i].Value), text(fb[i].Value))
			}
		}
		d.add(tableSection("ข้อมูลเกิด", "", t, ""))
	}
	if o.has(SectionWheels) {
		d.add(section{Title: "ราศีจักร", Blocks: []block{
			{Figures: []figure{
				{SVG: smallWheel("ราศีจักร", r.A.D1.Placements), Caption: a},
				{SVG: smallWheel("ราศีจักร", r.B.D1.Placements), Caption: b},
			}},
			{Reading: wheelReading([]string{a, b}, r.A.D1.Placements, r.B.D1.Placements)},
		}})
	}
	if o.has(SectionScore) {
		d.add(r.scoreSection(a, b))
	}
	if o.has(SectionPlanetTable) {
		d.add(tableSection("ตำแหน่งดาวของ "+a, "", natalTable(r.A, o), ""))
		d.add(tableSection("ตำแหน่งดาวของ "+b, "", natalTable(r.B, o), ""))
	}
	if o.has(SectionAspects) {
		d.add(tableSection("มุมระหว่างสองดวง", "", aspectTable("ดาวของ "+a, "ดาวของ "+b, r.Aspects), "ไม่มีดาวทำมุมกันระหว่างสองดวง"))
	}
	return d, nil
}

func (r Compatibility) scoreSection(a, b string) section {
	const title = "คะแนนสมพงษ์"
	if len(r.Score.Kootas) == 0 || r.Score.Max <= 0 {
		return section{Title: title, Blocks: []block{{Text: "ไม่มีข้อมูลคะแนน"}}}
	}
	t := table{Class: "kootas", Head: []string{"หัวข้อ", a, b, "คะแนน"}}
	for _, k := range r.Score.Kootas {
		t.add(text(k.Name), orDash(text(k.A)), orDash(text(k.B)), text(number(k.Score)+" / "+number(k.Max)))
	}
	return section{
		Title: title,
		Note:  "ตามตำรา " + a + " เป็นฝ่ายชาย และ " + b + " เป็นฝ่ายหญิง ลำดับนี้มีผลเฉพาะคะแนนวรรณะ",
		Blocks: []block{
			{Score: &score{number(r.Score.Total), number(r.Score.Max), int(math.Round(100 * r.Score.Total / r.Score.Max))}},
			{Table: &t},
		},
	}
}

func number(x float64) string {
	return strings.TrimSuffix(strings.TrimRight(fmt.Sprintf("%.2f", x), "0"), ".")
}

func (r Transit) fileBase() string {
	base := "ดาวจร " + clean(r.Natal.Birth.Name)
	if at, err := localMoment(r.Moment); err == nil {
		base = "ดาวจร " + shorten(clean(r.Natal.Birth.Name), 60) + " " + shortDate(at)
	}
	return base
}

func (r Transit) document() (document, error) {
	o := r.Options
	if err := prepare(o, r.Natal, r.Moment); err != nil {
		return document{}, err
	}
	for _, p := range r.Placements {
		if err := checkPlacement(p); err != nil {
			return document{}, err
		}
	}
	at, err := localMoment(r.Moment)
	if err != nil {
		return document{}, err
	}
	birth, err := localMoment(r.Natal)
	if err != nil {
		return document{}, err
	}
	d := document{
		Kind:  "ดาวจร",
		Title: shorten(personName(r.Natal.Birth), titleLength),
		Lead:  "ดาวจร" + longDate(at) + " เวลา " + clock(at),
	}
	if o.has(SectionBasicInfo) {
		var facts []fact
		if at.Format("-0700") != at.In(birth.Location()).Format("-0700") {
			there := at.In(birth.Location())
			facts = append(facts, fact{"เวลาเดียวกันในเขตเวลาเกิด", longDate(there) + " เวลา " + clock(there), true})
		}
		facts = append(facts, fact{"เขตเวลาดาวจร", zoneName(at), false})
		if p := clean(r.Moment.Birth.Place); p != "" {
			facts = append(facts, fact{"สถานที่ดาวจร", p, baseLength(p) > 28})
		}
		facts = append(facts, r.runningPeriods(at)...)
		natal, err := personFacts(r.Natal)
		if err != nil {
			return document{}, err
		}
		natal = without(natal, "พิกัด", "จันทร์", "ตนุเศษ")
		if d.Title == personName(r.Natal.Birth) {
			natal = without(natal, "ชื่อ")
		}
		d.add(section{Blocks: []block{{Facts: append(natal, facts...)}}})
	}
	if o.has(SectionWheels) {
		d.add(section{Blocks: []block{
			{Figures: []figure{{SVG: dial(r.Placements, r.Natal.D1.Placements, r.Placements, r.Natal.D1.LagnaSign), Class: "large medium",
				Caption: "วงกลางคือดวงกำเนิด วงนอกคือดาวจร ชื่อภพนับจากลัคนากำเนิด"}}},
			{Reading: wheelReading([]string{"ดวงกำเนิด", "ดาวจร"}, r.Natal.D1.Placements, r.Placements)},
		}})
	}
	if o.has(SectionPlanetTable) {
		d.add(tableSection("ตำแหน่งดาวจร", "เรือนและเจ้าเรือนนับจากลัคนากำเนิด",
			planetTable(r.Placements, r.Moment.D3.Placements, r.Moment.D9.Placements, o), "ไม่มีข้อมูลดาวจร"))
		d.add(tableSection("ตำแหน่งดาวกำเนิด", "", natalTable(r.Natal, o), ""))
	}
	if o.has(SectionAspects) {
		d.add(tableSection("มุมถึงดวงกำเนิด", "", aspectTable("ดาวจร", "ดาวกำเนิด", r.Aspects), "ไม่มีดาวจรทำมุมกับดวงกำเนิด"))
	}
	return d, nil
}

// runningPeriods are the dasha and the Taksa year at the moment of the transit.
func (r Transit) runningPeriods(at time.Time) []fact {
	var out []fact
	if maha, antar, ok := chart.DashaAt(r.Natal.Dashas, at); ok && r.Options.has(SectionDasha) {
		out = append(out, fact{"มหาทศา", chart.BodyName(maha.Lord) + " แทรก" + chart.BodyName(antar.Lord), false})
	}
	birth, err := localMoment(r.Natal)
	if err != nil || r.Natal.Taksa == nil || !r.Options.has(SectionTaksa) || at.Before(birth) {
		return out
	}
	age := fullYears(birth, at) + 1
	for _, a := range r.Natal.Taksa.Ages {
		if a.Age == age {
			out = append(out, fact{"ทักษาจร", fmt.Sprintf("อายุย่าง %d ดาว%s ตกภูมิ%s", age, chart.BodyName(a.Body), a.Place), false})
		}
	}
	return out
}

func (r Scan) birth() model.BirthData { return r.Result.Natal.Birth }

func (r Scan) fileBase() string {
	base := "ปฏิทินดาวจร " + shorten(clean(r.birth().Name), 50)
	if from, to, err := r.period(); err == nil {
		base += " " + shortDate(from) + " ถึง " + shortDate(to)
	}
	return base
}

// period is the scanned time in the birth timezone.
func (r Scan) period() (from, to time.Time, err error) {
	birth, err := localMoment(r.Result.Natal)
	if err != nil {
		return from, to, err
	}
	loc := birth.Location()
	return r.Result.Request.From.In(loc), r.Result.Request.To.In(loc), nil
}

// events are in time order, whatever order they came in.
func (r Scan) events() []model.TransitEvent {
	return slices.SortedStableFunc(slices.Values(r.Result.Events), func(a, b model.TransitEvent) int {
		return a.Time.Compare(b.Time)
	})
}

func (r Scan) check() error {
	if err := prepare(r.Options, r.Result.Natal); err != nil {
		return err
	}
	for i, e := range r.Result.Events {
		if e.Time.IsZero() || chart.Numeral(e.Body) == "" || chart.SignName(e.ToSign) == "" || chart.SignName(e.FromSign) == "" {
			return badInput(fmt.Errorf("event %d is not complete", i+1))
		}
		if err := checkPlacement(e.Transit); err != nil {
			return err
		}
	}
	return nil
}

func (r Scan) document() (document, error) {
	if err := r.check(); err != nil {
		return document{}, err
	}
	o, natal := r.Options, r.Result.Natal
	from, to, err := r.period()
	if err != nil {
		return document{}, err
	}
	d := document{
		Kind:  "ปฏิทินดาวจร",
		Title: shorten(personName(natal.Birth), titleLength),
		Lead:  shortDate(from) + " ถึง " + shortDate(to),
	}
	if o.has(SectionBasicInfo) {
		facts, err := personFacts(natal)
		if err != nil {
			return document{}, err
		}
		found := []fact{
			{"ช่วงเวลา", shortDate(from) + " " + clock(from) + " ถึง " + shortDate(to) + " " + clock(to), true},
			{"ดาวที่ค้นหา", strings.Join(bodyNames(r.Result.Request.Bodies), ", "), true},
			{"พบ", fmt.Sprintf("%d เหตุการณ์", len(r.Result.Events)), true},
		}
		d.add(section{Blocks: []block{{Facts: append(found, facts...)}}})
	}

	t := table{Class: "events", Head: []string{"วันเวลา", "เหตุการณ์", "ตำแหน่ง", "เรือน", "มุมกับดวงกำเนิด"}}
	for _, e := range r.events() {
		at := e.Time.In(from.Location())
		title := fmt.Sprintf("%s %d", monthNames[at.Month()-1], buddhistYear(at))
		if n := len(t.Groups); n == 0 || t.Groups[n-1].Title != title {
			t.Groups = append(t.Groups, group{Title: title})
		}
		var aspects []string
		for _, a := range e.Aspects {
			aspects = append(aspects, aspectText(a))
		}
		t.add(
			text(fmt.Sprintf("%d %s %s", at.Day(), monthShort[at.Month()-1], clock(at))),
			cell{Badge: chart.Numeral(e.Body), Text: eventText(e, "")},
			text(chart.SignName(e.Transit.Sign)+" "+degrees(e.Transit.DegreeInSign)),
			text(chart.HouseName(e.Transit.House)),
			list(aspects),
		)
	}
	d.add(tableSection("ลำดับเหตุการณ์", "เวลาตามเขตเวลาเกิด "+zoneName(from)+" เรือนนับจากลัคนากำเนิด", t, "ไม่พบเหตุการณ์ในช่วงเวลานี้"))

	if o.has(SectionWheels) {
		d.add(section{Title: "ดวงกำเนิดที่ใช้อ้างอิง", Blocks: []block{
			{Figures: []figure{{SVG: smallWheel("ราศีจักร", natal.D1.Placements), Caption: "ราศีจักร"}}},
			{Reading: wheelReading([]string{"ราศีจักร"}, natal.D1.Placements)},
		}})
	}
	if o.has(SectionPlanetTable) {
		d.add(tableSection("ตำแหน่งดาวกำเนิด", "", natalTable(natal, o), ""))
	}
	return d, nil
}

func (d *document) add(s section) { d.Sections = append(d.Sections, s) }

func prepare(o Options, charts ...model.Chart) error {
	if err := o.check(); err != nil {
		return err
	}
	for _, c := range charts {
		if err := checkChart(c); err != nil {
			return err
		}
	}
	return nil
}
