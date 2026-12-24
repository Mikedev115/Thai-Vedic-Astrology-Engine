package export

import (
	"reflect"
	"strings"
	"testing"

	"aetoxastro/internal/chart"
	"aetoxastro/internal/view"
)

func markdownOf(t *testing.T, r Report) string {
	t.Helper()
	text, err := Markdown(r)
	if err != nil {
		t.Fatal(err)
	}
	checkMarkdown(t, text)
	page, err := HTML(r)
	if err != nil {
		t.Fatal(err)
	}
	checkHTML(t, page)
	return string(text)
}

// Every section a report offers says something when it is the only one.
func TestEachSectionAlone(t *testing.T) {
	offered := map[string][]Section{ // as in ExportDialog.svelte
		"natal":         {SectionBasicInfo, SectionWheels, SectionPlanetTable, SectionYogas, SectionAspects, SectionDasha, SectionTaksa},
		"compatibility": {SectionBasicInfo, SectionWheels, SectionRules, SectionPlanetTable, SectionAspects},
		"transit":       {SectionBasicInfo, SectionWheels, SectionPlanetTable, SectionAspects, SectionDasha, SectionTaksa},
	}
	for name, sections := range offered {
		for _, s := range sections {
			if strings.Contains(markdownOf(t, reports(t, Options{Sections: []Section{s}})[name]), "ไม่ได้เลือกหัวข้อ") {
				t.Errorf("%s with only %s is empty", name, s)
			}
		}
	}
}

func TestRunningPeriodsOfTransit(t *testing.T) {
	const dasha, taksa = "ราหู แทรกจันทร์", "อายุย่าง 35 ดาวพุธ ตกภูมิกาลกิณี"
	for _, x := range []struct {
		sections []Section
		want     []string
		not      []string
	}{
		{[]Section{SectionDasha}, []string{"## มหาทศา\n\n" + dasha}, []string{taksa}},
		{[]Section{SectionTaksa}, []string{"## ทักษาจร\n\n" + taksa}, []string{dasha}},
		{[]Section{SectionDasha, SectionTaksa, SectionBasicInfo}, []string{"| มหาทศา | " + dasha + " |", "| ทักษาจร | " + taksa + " |"}, []string{"## มหาทศา", "## ทักษาจร"}},
		{[]Section{SectionBasicInfo}, nil, []string{dasha, taksa}},
	} {
		text := markdownOf(t, reports(t, Options{Sections: x.sections})["transit"])
		for _, w := range x.want {
			if !strings.Contains(text, w) {
				t.Errorf("%v lacks %q", x.sections, w)
			}
		}
		for _, w := range x.not {
			if strings.Contains(text, w) {
				t.Errorf("%v has %q", x.sections, w)
			}
		}
	}

	r := reports(t, Options{Sections: []Section{SectionDasha, SectionTaksa}})["transit"].(Transit)
	r.Natal.Dashas, r.Natal.Taksa = nil, nil
	text := markdownOf(t, r)
	for _, w := range []string{"ไม่มีข้อมูลมหาทศาในเวลานี้", "ไม่มีข้อมูลทักษาจรในเวลานี้"} {
		if !strings.Contains(text, w) {
			t.Errorf("without the data: no %q", w)
		}
	}
}

func without1(c Column) []Column {
	var out []Column
	for _, x := range Columns {
		if x != c {
			out = append(out, x)
		}
	}
	return out
}

func titles(tab table) []string {
	var out []string
	for _, g := range tab.Groups {
		out = append(out, g.Title)
	}
	return out
}

// A column that is switched off leaves every table of the planets.
func TestColumnsOfAllTables(t *testing.T) {
	c := chartOf(t, somying)
	const d1, d3, d9 = "ราศีจักร", "ตรียางค์จักร", "นวางค์จักร"
	for _, x := range []struct {
		columns       []Column
		wheels        []string // the groups of the first two tables, the columns of the last
		head          []string
		reasons       bool
		houses, lords bool
	}{
		{nil, []string{d1, d3, d9}, []string{"ดาว", "ราศี", "ภพ", "เจ้าเรือนภพนั้น", "สถานะ"}, true, true, true},
		{without1(ColumnD3), []string{d1, d9}, []string{"ดาว", "ราศี", "ภพ", "เจ้าเรือนภพนั้น", "สถานะ"}, true, true, true},
		{without1(ColumnD9), []string{d1, d3}, []string{"ดาว", "ราศี", "ภพ", "เจ้าเรือนภพนั้น", "สถานะ"}, true, true, true},
		{without1(ColumnD1), []string{d3, d9}, []string{"ดาว", "ราศี", "ภพ", "เจ้าเรือนภพนั้น", "สถานะ"}, true, true, true},
		{without1(ColumnHouse), []string{d1, d3, d9}, []string{"ดาว", "ราศี", "เจ้าเรือนภพนั้น", "สถานะ"}, true, false, false},
		{without1(ColumnLordship), []string{d1, d3, d9}, []string{"ดาว", "ราศี", "ภพ", "สถานะ"}, true, true, false},
		{without1(ColumnDignity), []string{d1, d3, d9}, []string{"ดาว", "ราศี", "ภพ", "เจ้าเรือนภพนั้น"}, false, true, true},
		{[]Column{}, nil, []string{"ดาว", "ราศี"}, false, false, false},
	} {
		o := Options{Columns: x.columns}
		w, h := wheelTables(c, o), houseTable(c, o)
		why, err := reasonTable(c, o)
		if err != nil {
			t.Fatal(err)
		}
		if !reflect.DeepEqual(w.Head, x.head) || !reflect.DeepEqual(titles(w), x.wheels) {
			t.Errorf("%v: the wheels have %v %v", x.columns, w.Head, titles(w))
		}
		if why.empty() == x.reasons || x.reasons && !reflect.DeepEqual(titles(why), x.wheels) {
			t.Errorf("%v: the reasons have %v", x.columns, titles(why))
		}
		if h.empty() == x.houses || x.houses && !reflect.DeepEqual(h.Head, append([]string{"ภพ"}, x.wheels...)) {
			t.Errorf("%v: the houses have %v", x.columns, h.Head)
		}
		if x.houses && (h.Groups[0].Rows[0].Cells[1].Note != "") != x.lords {
			t.Errorf("%v: the lords of the houses are wrong", x.columns)
		}
	}

	degree := degrees(c.D1.Placements[1].DegreeInSign)
	for _, r := range wheelTables(c, Options{Columns: without1(ColumnDegrees)}).Groups[0].Rows {
		if r.Cells[1].Note != "" {
			t.Errorf("%s still has %q", r.Cells[0].Text, r.Cells[1].Note)
		}
	}
	o := Options{Sections: []Section{SectionPlanetTable}, Columns: without1(ColumnDegrees)}
	if strings.Contains(markdownOf(t, Natal{c, o}), degree) {
		t.Error("the degrees are switched off but printed")
	}
	o.Columns = []Column{}
	if text := markdownOf(t, Natal{c, o}); strings.Count(text, "## ") != 1 {
		t.Errorf("no columns, but more than the names:\n%s", text)
	}
	o.Columns = without1(ColumnLordship)
	if text := markdownOf(t, Natal{c, o}); strings.Contains(text, "เจ้าเรือน |") || !strings.Contains(text, "## ภพ\n") {
		t.Error("the lords are switched off but named")
	}
}

// The file gives the same reasons as the screen, each with its planet.
func TestReasonsMatchTheScreen(t *testing.T) {
	poisons := 0
	for _, b := range []struct{ r Natal }{{Natal{Chart: chartOf(t, somying)}}, {Natal{Chart: chartOf(t, somchai)}}, {Natal{Chart: stellium(t)}}} {
		text := markdownOf(t, b.r)
		v, err := view.Of(b.r.Chart)
		if err != nil {
			t.Fatal(err)
		}
		for name, rows := range map[string][]view.Row{"ราศีจักร": v.Rows, "ตรียางค์จักร": v.Divided.D3, "นวางค์จักร": v.Divided.D9} {
			part := text[strings.Index(text, "## ที่มาของสถานะ"):]
			part = part[strings.Index(part, "### "+name)+4:]
			part, _, _ = strings.Cut(part, "\n#")
			for _, r := range rows {
				for _, m := range r.Marks {
					if m.Why == "" {
						t.Errorf("%s: %s of %s has no reason", name, m.Text, r.Name)
					}
					if w := "| " + chart.Numeral(r.Body) + " " + r.Name + " | " + md(m.Text) + " | " + md(m.Why) + " |"; !strings.Contains(part, w) {
						t.Errorf("%s lacks %q", name, w)
					}
				}
				if name == "ตรียางค์จักร" && r.Poison != "" {
					poisons++
					if w := "| " + md(r.Poison) + " | " + md(r.PoisonWhy) + " |"; !strings.Contains(part, w) {
						t.Errorf("%s lacks %q", name, w)
					}
				}
			}
		}
	}
	if poisons == 0 {
		t.Error("no example has a ตรียางค์พิษ")
	}
}
