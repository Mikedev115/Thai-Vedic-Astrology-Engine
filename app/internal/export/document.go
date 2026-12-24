package export

import (
	"fmt"
	"math"
	"slices"
	"strings"
	"time"

	"aetoxastro/internal/chart"
	"aetoxastro/internal/model"
	"aetoxastro/internal/taksa"
	"aetoxastro/internal/view"
)

// document is a report before it becomes HTML or Markdown. All text in it is
// plain and unescaped; each writer escapes for its own format.
type document struct {
	Kind     string // "ดวงกำเนิด"
	Title    string // who or what it is about
	Lead     string
	Sections []section
	// Cover is how many of the first sections share the first page with the
	// heading. The large drawing on it takes the room the rest leaves.
	Cover int
}

type section struct {
	Part   Section // the choice it belongs to; the preview finds it by this
	Title  string
	Note   string
	Blocks []block
}

// block holds exactly one of its fields.
type block struct {
	Text    string
	Facts   []fact
	Table   *table
	Cards   []card   // small tables side by side
	Figures []figure // drawings, in HTML only
	Reading *table   // what the figures show, in Markdown only
	Taksa   []taksaCell
}

type fact struct {
	Name, Value string
	Wide        bool // needs a line of its own
}

type table struct {
	Class  string
	Head   []string
	Groups []group
}

// group is a run of rows with an optional heading of its own.
type group struct {
	Title string
	Rows  []row
}

type row struct {
	Current bool // the period running now
	Cells   []cell
}

type cell struct {
	Badge string // planet numeral
	Text  string
	List  []string // parts that are not broken over two lines
	Note  string
}

type card struct {
	Title string
	Badge string
	Table table
}

type figure struct {
	Caption string
	SVG     string // built from fixed text only, never from user text
	Class   string // "large", "large medium" or "" for a small wheel
}

type taksaCell struct {
	Badge, Name string
	Class       string
	Centre      bool
}

func (t *table) add(cells ...cell) *row {
	if len(t.Groups) == 0 {
		t.Groups = []group{{}}
	}
	g := &t.Groups[len(t.Groups)-1]
	g.Rows = append(g.Rows, row{Cells: cells})
	return &g.Rows[len(g.Rows)-1]
}

func (t *table) empty() bool {
	return !slices.ContainsFunc(t.Groups, func(g group) bool { return len(g.Rows) > 0 })
}

// addTable adds a table below the rest, unless it is empty.
func (s *section) addTable(t table) {
	if !t.empty() {
		s.Blocks = append(s.Blocks, block{Table: &t})
	}
}

func text(s string) cell       { return cell{Text: s} }
func planet(b model.Body) cell { return cell{Badge: chart.Numeral(b), Text: chart.BodyName(b)} }
func list(parts []string) cell { return orDash(cell{List: parts}) }
func bodyNames(b []model.Body) []string {
	out := make([]string, len(b))
	for i, x := range b {
		out[i] = chart.BodyName(x)
	}
	return out
}

func orDash(c cell) cell {
	if c.Text == "" && len(c.List) == 0 {
		c.Text = "–"
	}
	return c
}

// tableSection is a section with one table, or a line of text when it is empty.
func tableSection(title, note string, t table, whenEmpty string) section {
	if t.empty() {
		return section{Title: title, Blocks: []block{{Text: whenEmpty}}}
	}
	return section{Title: title, Note: note, Blocks: []block{{Table: &t}}}
}

// marks are the states of a planet that matter to a reader. Rahu and Ketu always
// move backward, so พักร says nothing about them and is left out.
func marks(p model.Placement) string {
	var out []string
	if p.Retrograde && p.Body != model.Rahu && p.Body != model.Ketu {
		out = append(out, "พักร")
	}
	if p.Combust {
		out = append(out, "ดับ")
	}
	return strings.Join(out, " ")
}

// planetTable follows the columns of MyHora. d1 may carry houses counted from
// another lagna. d3 and d9 are matched by body.
func planetTable(d1, d3, d9 []model.Placement, o Options) table {
	bySign := func(p []model.Placement) map[model.Body]int {
		m := map[model.Body]int{}
		for _, x := range p {
			m[x.Body] = x.Sign
		}
		return m
	}
	s3, s9 := bySign(d3), bySign(d9)
	columns := []struct {
		column Column
		head   string
		cell   func(model.Placement) cell
	}{
		{ColumnD1, "ราศี", func(p model.Placement) cell { return text(chart.SignName(p.Sign)) }},
		{ColumnDegrees, "องศา", func(p model.Placement) cell { return text(degrees(p.DegreeInSign)) }},
		{ColumnD3, "ตรียางค์", func(p model.Placement) cell {
			return cell{Text: chart.SignName(s3[p.Body]), Note: p.Poison}
		}},
		{ColumnD9, "นวางค์", func(p model.Placement) cell { return text(chart.SignName(s9[p.Body])) }},
		{ColumnNakshatra, "นักษัตร", func(p model.Placement) cell { return text(chart.NakshatraName(p.Nakshatra)) }},
		{ColumnNakshatra, "ฤกษ์", func(p model.Placement) cell { return text(chart.RerkName(p.Nakshatra)) }},
		{ColumnNakshatra, "บาท", func(p model.Placement) cell { return text(fmt.Sprint(p.Pada)) }},
		{ColumnHouse, "เรือน", func(p model.Placement) cell { return text(chart.HouseName(p.House)) }},
		{ColumnLordship, "เจ้าเรือน", func(p model.Placement) cell { return list(houseList(p.Lordships)) }},
		{ColumnDignity, "มาตรฐาน", func(p model.Placement) cell { return list(p.Dignities) }},
	}
	t := table{Class: "planets", Head: []string{"ดาว"}}
	for _, c := range columns {
		if o.hasColumn(c.column) {
			t.Head = append(t.Head, c.head)
		}
	}
	for _, p := range d1 {
		name := planet(p.Body)
		name.Note = marks(p)
		cells := []cell{name}
		for _, c := range columns {
			if o.hasColumn(c.column) {
				cells = append(cells, c.cell(p))
			}
		}
		t.add(cells...)
	}
	return t
}

func natalTable(c model.Chart, o Options) table {
	return planetTable(c.D1.Placements, c.D3.Placements, c.D9.Placements, o)
}

// wheel is one of the three wheels in words. The columns D1, D3 and D9 choose
// which of them the tables below show.
type wheel struct {
	column Column
	title  string
	view.WheelTable
}

func wheelsOf(c model.Chart, o Options) []wheel {
	v := view.TablesOf(c)
	return slices.DeleteFunc([]wheel{
		{ColumnD1, "ราศีจักร", v.D1}, {ColumnD3, "ตรียางค์จักร", v.D3}, {ColumnD9, "นวางค์จักร", v.D9},
	}, func(w wheel) bool { return !o.hasColumn(w.column) })
}

// wheelTables shows D1, D3 and D9 body by body: the house, its lords and the
// standard in that wheel. The sign always stands there.
func wheelTables(c model.Chart, o Options) table {
	columns := []struct {
		column Column
		head   string
		cell   func(view.WheelRow) cell
	}{
		{ColumnHouse, "ภพ", func(r view.WheelRow) cell { return text(fmt.Sprintf("%d %s", r.House, r.HouseName)) }},
		{ColumnLordship, "เจ้าเรือนภพนั้น", func(r view.WheelRow) cell { return text(strings.Join(r.Lords, "/")) }},
		{ColumnDignity, "สถานะ", func(r view.WheelRow) cell {
			status := make([]string, len(r.Status))
			for i, m := range r.Status {
				status[i] = m.Text
			}
			return list(status)
		}},
	}
	t := table{Class: "wheel-tables", Head: []string{"ดาว", "ราศี"}}
	for _, x := range columns {
		if o.hasColumn(x.column) {
			t.Head = append(t.Head, x.head)
		}
	}
	for _, w := range wheelsOf(c, o) {
		g := group{Title: w.title}
		for _, r := range w.Rows {
			sign := cell{Text: r.Sign, Note: r.Poison} // only D3 has one, and only D1 a degree
			if o.hasColumn(ColumnDegrees) && r.Degree != "" {
				sign.Note = r.Degree
			}
			cells := []cell{{Badge: r.Numeral, Text: r.Name}, sign}
			for _, x := range columns {
				if o.hasColumn(x.column) {
					cells = append(cells, x.cell(r))
				}
			}
			g.Rows = append(g.Rows, row{Cells: cells})
		}
		t.Groups = append(t.Groups, g)
	}
	return t
}

// reasonTable tells which rule gave each planet its marks, as the screen does.
// It belongs to the column of the standards.
func reasonTable(c model.Chart, o Options) (table, error) {
	t := table{Class: "reasons", Head: []string{"ดาว", "สถานะ", "ได้เพราะ"}}
	if !o.hasColumn(ColumnDignity) {
		return t, nil
	}
	v, err := view.Of(c)
	if err != nil {
		return table{}, badInput(err)
	}
	for _, w := range []struct {
		column Column
		title  string
		rows   []view.Row
	}{{ColumnD1, "ราศีจักร", v.Rows}, {ColumnD3, "ตรียางค์จักร", v.Divided.D3}, {ColumnD9, "นวางค์จักร", v.Divided.D9}} {
		if !o.hasColumn(w.column) {
			continue
		}
		g := group{Title: w.title}
		for _, r := range w.rows {
			marks := r.Marks
			if w.column == ColumnD3 && r.Poison != "" { // it is said once, in its own wheel
				marks = append(slices.Clone(marks), view.Mark{Text: r.Poison, Why: r.PoisonWhy})
			}
			for _, m := range marks {
				g.Rows = append(g.Rows, row{Cells: []cell{{Badge: r.Numeral, Text: r.Name}, text(m.Text), orDash(text(m.Why))}})
			}
		}
		if len(g.Rows) > 0 {
			t.Groups = append(t.Groups, g)
		}
	}
	return t, nil
}

// houseTable lists the sign and the lords of the twelve houses of D1, D3 and D9.
// It is empty when the houses or all wheels are switched off.
func houseTable(c model.Chart, o Options) table {
	t := table{Class: "houses", Head: []string{"ภพ"}}
	wheels := wheelsOf(c, o)
	if !o.hasColumn(ColumnHouse) || len(wheels) == 0 {
		return t
	}
	for _, w := range wheels {
		t.Head = append(t.Head, w.title)
	}
	for i, h := range wheels[0].Houses {
		cells := []cell{text(fmt.Sprintf("%d %s", h.House, h.Name))}
		for _, w := range wheels {
			x := cell{Text: w.Houses[i].Sign}
			if o.hasColumn(ColumnLordship) {
				x.Note = strings.Join(w.Houses[i].Lords, "/")
			}
			cells = append(cells, x)
		}
		t.add(cells...)
	}
	return t
}

// personFacts describes a birth. The full name is here; headings may shorten it.
func personFacts(c model.Chart) ([]fact, error) {
	at, err := localMoment(c)
	if err != nil {
		return nil, err
	}
	place := clean(c.Birth.Place)
	if place == "" {
		place = "ไม่ระบุ"
	}
	lagna, moon := c.D1.Placements[0], c.D1.Placements[2]
	facts := []fact{
		{"ชื่อ", personName(c.Birth), true},
		{"วันเกิด", longDate(at), false},
		{"เวลาเกิด", clock(at), false},
		{"สถานที่เกิด", place, baseLength(place) > 28},
		{"พิกัด", fmt.Sprintf("%.4f, %.4f", c.Birth.Lat, c.Birth.Lon), false},
		{"เขตเวลาเกิด", zoneName(at), false},
		{"ลัคนา", "ราศี" + chart.SignName(lagna.Sign) + " " + degrees(lagna.DegreeInSign), false},
		{"จันทร์", "ราศี" + chart.SignName(moon.Sign) + " นักษัตร" + chart.NakshatraName(moon.Nakshatra), false},
	}
	if t, err := chart.FindTanuSet(c.D1); err == nil {
		facts = append(facts, fact{"ตนุเศษ", chart.BodyName(t.Body), false})
	}
	return facts, nil
}

// without drops the facts with these names.
func without(facts []fact, names ...string) []fact {
	return slices.DeleteFunc(facts, func(f fact) bool { return slices.Contains(names, f.Name) })
}

// wheelReading lists the planets of each wheel sign by sign, for formats
// without drawings.
func wheelReading(names []string, wheels ...[]model.Placement) *table {
	t := &table{Head: append([]string{"ราศี"}, names...)}
	for sign := 1; sign <= 12; sign++ {
		cells := []cell{text(chart.SignName(sign))}
		for _, w := range wheels {
			var in []string
			for _, p := range w {
				if p.Sign == sign {
					in = append(in, chart.Numeral(p.Body)+" "+chart.BodyName(p.Body))
				}
			}
			cells = append(cells, list(in))
		}
		t.add(cells...)
	}
	return t
}

func aspectTable(headA, headB string, aspects []model.Aspect) table {
	t := table{Class: "aspects", Head: []string{headA, "มุม", headB, "ห่างจากมุมพอดี"}}
	for _, a := range aspects {
		t.add(planet(a.A), text(fmt.Sprintf("%s (%d°)", aspectName(a.Angle), a.Angle)), planet(a.B), text(degrees(a.Orb)))
	}
	return t
}

// otherWheels are the wheels whose yogas and aspects are only listed in short.
func otherWheels(c model.Chart) []struct {
	name string
	model.Division
} {
	return []struct {
		name string
		model.Division
	}{{"ตรียางค์จักร", c.D3}, {"นวางค์จักร", c.D9}}
}

func effect(y model.Yoga) string {
	if y.Good {
		return "ส่งเสริม"
	}
	return "ควรระวัง"
}

// otherYogas lists the yogas of D3 and D9 without the descriptions. Planets that
// make the same yoga alone in the same house share a row.
func otherYogas(c model.Chart) table {
	t := table{Class: "other-yogas", Head: []string{"โยค", "ดาว", "ภพ", "ผล"}}
	for _, w := range otherWheels(c) {
		g := group{Title: w.name}
		rows := map[string]int{}
		for _, y := range w.Yogas {
			key := fmt.Sprint(y.Name, y.House, y.Good)
			if i, ok := rows[key]; ok && len(y.Bodies) == 1 {
				stars := &g.Rows[i].Cells[1].List
				*stars = append(*stars, bodyNames(y.Bodies)...)
				continue
			}
			if len(y.Bodies) == 1 {
				rows[key] = len(g.Rows)
			}
			g.Rows = append(g.Rows, row{Cells: []cell{
				text(y.Name), list(bodyNames(y.Bodies)), text(chart.HouseName(y.House)), text(effect(y)),
			}})
		}
		if len(g.Rows) > 0 {
			t.Groups = append(t.Groups, g)
		}
	}
	return t
}

// otherAspects lists the aspects of D3 and D9 with a row for each angle.
func otherAspects(c model.Chart) table {
	t := table{Class: "other-aspects", Head: []string{"มุม", "ดาวคู่ที่ทำมุมกัน และระยะห่างจากมุมพอดี"}}
	for _, w := range otherWheels(c) {
		g := group{Title: w.name}
		for _, angle := range []int{0, 60, 90, 120, 180} {
			var pairs []string
			for _, a := range w.Aspects {
				if a.Angle == angle {
					pairs = append(pairs, chart.BodyName(a.A)+"–"+chart.BodyName(a.B)+" "+degrees(a.Orb))
				}
			}
			if len(pairs) > 0 {
				g.Rows = append(g.Rows, row{Cells: []cell{text(fmt.Sprintf("%s (%d°)", aspectName(angle), angle)), list(pairs)}})
			}
		}
		if len(g.Rows) > 0 {
			t.Groups = append(t.Groups, g)
		}
	}
	return t
}

func running(start, end, now time.Time) bool { return !now.Before(start) && now.Before(end) }

func dashaSection(c model.Chart, now time.Time) (section, error) {
	birth, err := localMoment(c)
	if err != nil {
		return section{}, err
	}
	loc := birth.Location()
	main := table{Class: "dasha", Head: []string{"ดาวเสวยอายุ", "เริ่ม", "สิ้นสุด", "อายุ"}}
	var cards []card
	for _, d := range c.Dashas {
		start, end := d.Start.In(loc), d.End.In(loc)
		lord := planet(d.Lord)
		if running(start, end, now) {
			lord.Note = "ขณะนี้"
		}
		main.add(lord, text(shortDate(start)), text(shortDate(end)),
			text(ageRange(fullYears(birth, start), fullYears(birth, end)))).Current = lord.Note != ""
		k := card{Badge: chart.Numeral(d.Lord), Title: chart.BodyName(d.Lord), Table: table{Head: []string{"ดาวแทรก", "เริ่ม"}}}
		for _, s := range d.Sub {
			sub := planet(s.Lord)
			if running(s.Start, s.End, now) {
				sub.Note = "ขณะนี้"
			}
			k.Table.add(sub, text(shortDate(s.Start.In(loc)))).Current = sub.Note != ""
		}
		if !k.Table.empty() {
			cards = append(cards, k)
		}
	}
	s := tableSection("มหาทศา", "ช่วงชีวิตแบบวิมโชตตรี คำนวณจากนักษัตรของดาวจันทร์ คำว่าขณะนี้นับถึงวันที่ "+shortDate(now.In(loc)), main, "ไม่มีข้อมูลมหาทศา")
	if len(cards) > 0 {
		s.Blocks = append(s.Blocks, block{Cards: cards})
	}
	return s, nil
}

func ageRange(from, to int) string {
	if to == 0 {
		return "ไม่ถึง 1 ปี"
	}
	return fmt.Sprintf("%d–%d ปี", from, to)
}

// fullYears is the age at t in completed years.
func fullYears(birth, t time.Time) int {
	years := t.Year() - birth.Year()
	if t.Before(birth.AddDate(years, 0, 0)) {
		years--
	}
	return max(years, 0)
}

// taksaGrid is the table read row by row: Sun, Moon and Mars on top, Venus and
// Mercury beside the centre, Rahu, Jupiter and Saturn below.
var taksaGrid = [9]model.Body{
	model.Sun, model.Moon, model.Mars, model.Venus, "", model.Mercury, model.Rahu, model.Jupiter, model.Saturn,
}

const taksaYears = 9 // running ages printed, one round of the table

func taksaSection(c model.Chart, now time.Time) (section, error) {
	const title = "ทักษา"
	if c.Taksa == nil || len(c.Taksa.Places) == 0 {
		return section{Title: title, Blocks: []block{{Text: "ไม่มีข้อมูลทักษา"}}}, nil
	}
	birth, err := localMoment(c)
	if err != nil {
		return section{}, err
	}
	t := c.Taksa
	s := section{Title: title}
	if t.BeforeSunrise {
		s.Note = "เกิดก่อน 06:00 น. ทักษาจึงนับเป็นวันก่อนหน้า คือ" + t.BirthDayName
	}

	places := table{Class: "taksa-places", Head: []string{"ภูมิ", "ดาว", "อักษร", "ความหมาย"}}
	name := map[model.Body]string{}
	for _, p := range t.Places {
		name[p.Body] = p.Name
		places.add(text(p.Name), planet(p.Body), text(strings.Join(p.Letters, " ")), text(p.Meaning))
	}
	var grid []taksaCell
	for _, b := range taksaGrid {
		x := taksaCell{Badge: chart.Numeral(b), Name: name[b]}
		switch {
		case b == "":
			x = taksaCell{Name: "เกิด" + t.BirthDayName, Centre: true, Class: "centre"}
		case b == t.BirthBody:
			x.Class = "birth"
		case x.Name == "กาลกิณี":
			x.Class = "bad"
		}
		grid = append(grid, x)
	}
	s.Blocks = []block{{Taksa: grid}, {Table: &places}}

	current := fullYears(birth, now) + 1
	years := table{Class: "taksa-years", Head: []string{"อายุย่าง", "ช่วงเวลา", "ดาวจร", "ตกภูมิ"}}
	first := max(1, min(current, len(t.Ages)-taksaYears+1))
	for _, a := range t.Ages {
		if a.Age < first || a.Age >= first+taksaYears {
			continue
		}
		body := planet(a.Body)
		if a.Centre {
			body.Note = "ตกกลางตาราง ใช้พฤหัสบดีแทน"
		}
		age := text(fmt.Sprint(a.Age))
		if a.Age == current {
			age.Note = "ขณะนี้"
		}
		years.add(age, text(shortDate(birth.AddDate(a.Age-1, 0, 0))+" – "+shortDate(birth.AddDate(a.Age, 0, -1))),
			body, text(a.Place)).Current = a.Age == current
	}
	if !years.empty() {
		s.Blocks = append(s.Blocks, block{Table: &years})
	}
	return s, nil
}

// lifeSection is ทักษาเสวยอายุ, the periods of life by the strength of the planets.
func lifeSection(c model.Chart, now time.Time) (section, error) {
	birth, err := localMoment(c)
	if err != nil {
		return section{}, err
	}
	periods, err := taksa.LifePeriods(c.Taksa.BirthBody)
	if err != nil {
		return section{}, badInput(err)
	}
	age := exactAge(birth, now)
	current := func(p taksa.Period) string {
		if p.StartAge <= age && age < p.EndAge {
			return "ขณะนี้"
		}
		return ""
	}
	main := table{Class: "dasha", Head: []string{"ดาวเสวยอายุ", "เริ่ม", "สิ้นสุด", "อายุ"}}
	var cards []card
	for _, p := range periods {
		from, to := int(p.StartAge), int(p.EndAge)
		lord := planet(p.Body)
		lord.Note = current(p)
		main.add(lord, text(shortDate(birth.AddDate(from, 0, 0))), text(shortDate(birth.AddDate(to, 0, -1))),
			text(fmt.Sprintf("%d–%d ปี", from, to))).Current = lord.Note != ""
		k := card{Badge: chart.Numeral(p.Body), Title: chart.BodyName(p.Body), Table: table{Head: []string{"ดาวแทรก", "อายุที่เริ่ม"}}}
		for _, s := range p.Sub {
			sub := planet(s.Body)
			sub.Note = current(s)
			k.Table.add(sub, text(yearsAndMonths(s.StartAge))).Current = sub.Note != ""
		}
		cards = append(cards, k)
	}
	return section{
		Title:  "ทักษาเสวยอายุ",
		Note:   "ช่วงชีวิตตามกำลังดาว เริ่มจากดาววันเกิด ครบรอบเมื่ออายุ 108 ปี คำว่าขณะนี้นับถึงวันที่ " + shortDate(now.In(birth.Location())),
		Blocks: []block{{Table: &main}, {Cards: cards}},
	}, nil
}

// exactAge is the age in years with a fraction, or -1 before the birth. It is
// whole on each birthday.
func exactAge(birth, now time.Time) float64 {
	if now.Before(birth) {
		return -1
	}
	years := fullYears(birth, now)
	since := now.Sub(birth.AddDate(years, 0, 0)).Hours() / 24 / 365.25
	return float64(years) + min(since, 0.999)
}

func yearsAndMonths(age float64) string {
	months := int(math.Floor(age*12 + 1e-6))
	return fmt.Sprintf("%d ปี %d เดือน", months/12, months%12)
}
