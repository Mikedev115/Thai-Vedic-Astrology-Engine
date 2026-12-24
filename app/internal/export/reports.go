package export

import (
	"fmt"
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
		d.add(SectionBasicInfo, section{Blocks: []block{{Facts: facts}}})
	}
	if o.has(SectionWheels) {
		// As on the screen: the dial, and under it the three wheels and the Taksa.
		small := []figure{
			{SVG: smallWheel("ราศีจักร", c.D1.Placements), Caption: "ราศีจักร"},
			{SVG: smallWheel("ตรียางค์จักร", c.D3.Placements), Caption: "ตรียางค์จักร"},
			{SVG: smallWheel("นวางค์จักร", c.D9.Placements), Caption: "นวางค์จักร"},
		}
		if o.has(SectionTaksa) && c.Taksa != nil && len(c.Taksa.Places) > 0 {
			small = append(small, figure{SVG: smallTaksa(c.Taksa), Caption: "ทักษา"})
		}
		d.add(SectionWheels, section{Blocks: []block{
			{Figures: []figure{{SVG: dial(c.D1.Placements, c.D1.Placements, c.D9.Placements, c.D1.LagnaSign), Class: "large",
				Caption: "จักรราศีวิภาค วงกลางคือราศีจักร วงถัดมาคือนวางค์"}}},
			{Figures: small},
			{Reading: wheelReading([]string{"ราศีจักร", "ตรียางค์จักร", "นวางค์จักร"},
				c.D1.Placements, c.D3.Placements, c.D9.Placements)},
		}})
		d.Cover = len(d.Sections)
	}
	if o.has(SectionPlanetTable) {
		d.add(SectionPlanetTable, tableSection("ตำแหน่งดาว", "", natalTable(c, o), ""))
		reasons, err := reasonTable(c, o)
		if err != nil {
			return document{}, err
		}
		houses := "ภพและเจ้าเรือน"
		if !o.hasColumn(ColumnLordship) {
			houses = "ภพ"
		}
		for _, x := range []struct {
			title string
			table table
		}{{"ดาวในแต่ละจักร", wheelTables(c, o)}, {"ที่มาของสถานะ", reasons}, {houses, houseTable(c, o)}} {
			if !x.table.empty() { // its columns are switched off
				d.add(SectionPlanetTable, tableSection(x.title, "", x.table, ""))
			}
		}
	}
	if o.has(SectionYogas) {
		t := table{Class: "yogas", Head: []string{"โยค", "ดาว", "ภพ", "ผล", "คำอธิบาย"}}
		for _, y := range c.D1.Yogas {
			t.add(text(y.Name), list(bodyNames(y.Bodies)), text(chart.HouseName(y.House)), text(effect(y)), text(y.Description))
		}
		s := tableSection("โยคและเกณฑ์", "", t, "ไม่พบโยคในดวงนี้")
		s.addTable(otherYogas(c))
		d.add(SectionYogas, s)
	}
	if o.has(SectionAspects) {
		s := tableSection("มุมสัมพันธ์", "", aspectTable("ดาว", "กับดาว", c.D1.Aspects), "ไม่มีดาวทำมุมกันในระยะที่กำหนด")
		s.addTable(otherAspects(c))
		d.add(SectionAspects, s)
	}
	if o.has(SectionDasha) {
		s, err := dashaSection(c, o.now())
		if err != nil {
			return document{}, err
		}
		d.add(SectionDasha, s)
	}
	if o.has(SectionTaksa) {
		s, err := taksaSection(c, o.now())
		if err != nil {
			return document{}, err
		}
		d.add(SectionTaksa, s)
		if c.Taksa != nil {
			if s, err = lifeSection(c, o.now()); err != nil {
				return document{}, err
			}
			d.add(SectionTaksa, s)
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
		d.add(SectionBasicInfo, tableSection("ข้อมูลเกิด", "", t, ""))
	}
	if o.has(SectionWheels) {
		d.add(SectionWheels, section{Title: "ราศีจักร", Blocks: []block{
			{Figures: []figure{
				{SVG: smallWheel("ราศีจักร", r.A.D1.Placements), Caption: a},
				{SVG: smallWheel("ราศีจักร", r.B.D1.Placements), Caption: b},
			}},
			{Reading: wheelReading([]string{a, b}, r.A.D1.Placements, r.B.D1.Placements)},
		}})
	}
	if o.has(SectionRules) {
		d.add(SectionRules, r.rulesSection(a, b))
	}
	if o.has(SectionPlanetTable) {
		d.add(SectionPlanetTable, tableSection("ตำแหน่งดาวของ "+a, "", natalTable(r.A, o), ""))
		d.add(SectionPlanetTable, tableSection("ตำแหน่งดาวของ "+b, "", natalTable(r.B, o), ""))
	}
	if o.has(SectionAspects) {
		d.add(SectionAspects, tableSection("มุมระหว่างสองดวง", "", aspectTable("ดาวของ "+a, "ดาวของ "+b, r.Aspects), "ไม่มีดาวทำมุมกันระหว่างสองดวง"))
	}
	return d, nil
}

func (r Compatibility) rulesSection(a, b string) section {
	const title = "เกณฑ์สมพงศ์"
	if len(r.Rules) == 0 {
		return section{Title: title, Blocks: []block{{Text: "ไม่มีข้อมูลเกณฑ์"}}}
	}
	wheels := map[string]string{"d1": "ราศีจักร", "d9": "นวางค์จักร"}
	t := table{Class: "rules", Head: []string{"เกณฑ์", "จักร", a, b, "ผล"}}
	for _, x := range r.Rules {
		result := "ไม่เข้าเกณฑ์"
		if x.Met {
			result = x.Relation + " " + x.Text
		}
		t.add(text(x.Name), text(wheels[x.Division]), text(x.A), text(x.B), text(result))
	}
	return section{
		Title:  title,
		Note:   "คนที่ 1 คือ " + a + " คนที่ 2 คือ " + b + " ไม่เข้าเกณฑ์ไม่ได้แปลว่าไม่ดี และตำราไม่มีคะแนนรวม",
		Blocks: []block{{Table: &t}},
	}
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
		for _, p := range r.runningPeriods(at) {
			if p.Value != "" {
				facts = append(facts, p.fact)
			}
		}
		natal, err := personFacts(r.Natal)
		if err != nil {
			return document{}, err
		}
		natal = without(natal, "พิกัด", "จันทร์", "ตนุเศษ")
		if d.Title == personName(r.Natal.Birth) {
			natal = without(natal, "ชื่อ")
		}
		d.add(SectionBasicInfo, section{Blocks: []block{{Facts: append(natal, facts...)}}})
	} else {
		// Without the birth data they need a place of their own.
		for _, p := range r.runningPeriods(at) {
			value := p.Value
			if value == "" {
				value = "ไม่มีข้อมูล" + p.Name + "ในเวลานี้"
			}
			d.add(p.part, section{Title: p.Name, Blocks: []block{{Text: value}}})
		}
	}
	if o.has(SectionWheels) {
		d.add(SectionWheels, section{Blocks: []block{
			{Figures: []figure{{SVG: dial(r.Placements, r.Natal.D1.Placements, r.Placements, r.Natal.D1.LagnaSign), Class: "large medium",
				Caption: "วงกลางคือดวงกำเนิด วงนอกคือดาวจร ชื่อภพนับจากลัคนากำเนิด"}}},
			{Reading: wheelReading([]string{"ดวงกำเนิด", "ดาวจร"}, r.Natal.D1.Placements, r.Placements)},
		}})
	}
	if o.has(SectionPlanetTable) {
		d.add(SectionPlanetTable, tableSection("ตำแหน่งดาวจร", "เรือนและเจ้าเรือนนับจากลัคนากำเนิด",
			planetTable(r.Placements, r.Moment.D3.Placements, r.Moment.D9.Placements, o), "ไม่มีข้อมูลดาวจร"))
		d.add(SectionPlanetTable, tableSection("ตำแหน่งดาวกำเนิด", "", natalTable(r.Natal, o), ""))
	}
	if o.has(SectionAspects) {
		d.add(SectionAspects, tableSection("มุมถึงดวงกำเนิด", "", aspectTable("ดาวจร", "ดาวกำเนิด", r.Aspects), "ไม่มีดาวจรทำมุมกับดวงกำเนิด"))
	}
	return d, nil
}

// period is what runs at the moment of the transit, and the choice it belongs to.
type period struct {
	fact
	part Section
}

// runningPeriods are the chosen ones of the dasha and the Taksa year at the
// moment of the transit. The Value is "" when nothing runs then.
func (r Transit) runningPeriods(at time.Time) []period {
	var out []period
	if r.Options.has(SectionDasha) {
		p := period{fact{Name: "มหาทศา"}, SectionDasha}
		if maha, antar, ok := chart.DashaAt(r.Natal.Dashas, at); ok {
			p.Value = chart.BodyName(maha.Lord) + " แทรก" + chart.BodyName(antar.Lord)
		}
		out = append(out, p)
	}
	if r.Options.has(SectionTaksa) {
		out = append(out, period{fact{Name: "ทักษาจร", Value: r.taksaYear(at)}, SectionTaksa})
	}
	return out
}

func (r Transit) taksaYear(at time.Time) string {
	birth, err := localMoment(r.Natal)
	if err != nil || r.Natal.Taksa == nil || at.Before(birth) {
		return ""
	}
	age := fullYears(birth, at) + 1
	for _, a := range r.Natal.Taksa.Ages {
		if a.Age == age {
			return fmt.Sprintf("อายุย่าง %d ดาว%s ตกภูมิ%s", age, chart.BodyName(a.Body), a.Place)
		}
	}
	return ""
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
		d.add(SectionBasicInfo, section{Blocks: []block{{Facts: append(found, facts...)}}})
	}

	// The birth chart comes first: the houses, places and aspects below refer to it.
	if o.has(SectionWheels) {
		d.add(SectionWheels, section{Title: "ดวงกำเนิดที่ใช้อ้างอิง", Blocks: []block{
			{Figures: []figure{{SVG: smallWheel("ราศีจักร", natal.D1.Placements), Caption: "ราศีจักร"}}},
			{Reading: wheelReading([]string{"ราศีจักร"}, natal.D1.Placements)},
		}})
	}
	if o.has(SectionPlanetTable) {
		d.add(SectionPlanetTable, tableSection("ตำแหน่งดาวกำเนิด", "", natalTable(natal, o), ""))
	}

	taksa, err := r.taksa()
	if err != nil {
		return document{}, err
	}
	if !o.has(SectionTaksa) {
		taksa.natal = nil
	}
	t := table{Class: "events", Head: []string{"วันเวลา", "เหตุการณ์", "ตำแหน่ง", "เรือน", "มุมกับดวงกำเนิด"}}
	note := "เวลาตามเขตเวลาเกิด " + zoneName(from) + " เรือนนับจากลัคนากำเนิด"
	if taksa.natal != nil {
		d.add(SectionTaksa, taksa.section())
		t.Class = "events with-taksa"
		t.Head = slices.Insert(t.Head, 4, "ภูมิทักษา")
	}
	month := func(at time.Time) {
		title := fmt.Sprintf("%s %d", monthNames[at.Month()-1], buddhistYear(at))
		if n := len(t.Groups); n == 0 || t.Groups[n-1].Title != title {
			t.Groups = append(t.Groups, group{Title: title})
		}
	}
	// The changes of the Taksa stand between the events, where they happen.
	changes := taksa.inside()
	changesUntil := func(end time.Time) {
		for taksa.natal != nil && len(changes) > 0 && !changes[0].Time.After(end) {
			c := changes[0]
			changes = changes[1:]
			at := c.Time.In(from.Location())
			month(at)
			t.add(text(fmt.Sprintf("%d %s", at.Day(), monthShort[at.Month()-1])),
				cell{Badge: chart.Numeral(c.Body), Text: changeText(c)}, text("–"), text("–"),
				list([]string{"เดิม" + c.Place}), text("–")).Current = true
		}
	}
	for _, e := range r.events() {
		changesUntil(e.Time)
		at := e.Time.In(from.Location())
		month(at)
		var aspects []string
		for _, a := range e.Aspects {
			aspects = append(aspects, aspectText(a))
		}
		cells := []cell{
			text(fmt.Sprintf("%d %s %s", at.Day(), monthShort[at.Month()-1], clock(at))),
			cell{Badge: chart.Numeral(e.Body), Text: eventText(e, "")},
			text(chart.SignName(e.Transit.Sign) + " " + degrees(e.Transit.DegreeInSign)),
			text(chart.HouseName(e.Transit.House)),
			list(aspects),
		}
		if taksa.natal != nil {
			cells = slices.Insert(cells, 4, list(taksa.places(e.Body, e.Time)))
		}
		t.add(cells...)
	}
	if len(r.Result.Events) > 0 { // alone they would hide that nothing was found
		changesUntil(to)
	}
	d.add("", tableSection("ลำดับเหตุการณ์", note, t, "ไม่พบเหตุการณ์ในช่วงเวลานี้"))
	return d, nil
}

// add names the choice in Options that a section belongs to, "" for none.
func (d *document) add(part Section, s section) {
	s.Part = part
	d.Sections = append(d.Sections, s)
}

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
