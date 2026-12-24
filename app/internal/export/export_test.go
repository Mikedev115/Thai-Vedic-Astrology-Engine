package export

import (
	"bytes"
	"encoding/json"
	"fmt"
	"reflect"
	"regexp"
	"strings"
	"testing"
	"time"
	"unicode/utf8"

	"aetoxastro/internal/chart"
	"aetoxastro/internal/model"
)

// hostileNames are names that have broken exporters before.
var hostileNames = map[string]string{
	"quotes":   `สม"ชาย' "กล้า"`,
	"pipes":    "ก|ข||ค\\|ง",
	"script":   `</title><script>alert("x")</script><img src=x onerror=alert(1)>`,
	"slashes":  `../..\C:\ก/ข`,
	"emoji":    "ดาว 🌟👩‍👩‍👧 น้ำ",
	"newlines": "บรรทัดหนึ่ง\r\nบรรทัดสอง\nBEGIN:VEVENT\n| a | b |",
	"markdown": "*หนา* _เอียง_ `โค้ด` [ลิงก์](http://a) # หัว",
	"ics":      `ก;ข,ค\ง:จ`,
	"control":  "ก\x00\x1b\u202eข\xffค",
	"long":     strings.Repeat("กิ่งก้านที่ยาวมากผู้น้ำ", 60),
	"marks":    "ก" + strings.Repeat("่", 500),
	"spaces":   "   ",
	"empty":    "",
}

func named(b model.BirthData, name string) model.BirthData {
	b.Name, b.Place = name, name
	return b
}

func hostileReports(t *testing.T, name string) map[string]Report {
	t.Helper()
	o := Options{Generated: generated}
	a, b := chartOf(t, named(somchai, name)), chartOf(t, named(somying, name))
	pair, err := NewCompatibility(a, b, o)
	if err != nil {
		t.Fatal(err)
	}
	transit, err := NewTransit(b, chartOf(t, named(moment, name)), 3, o)
	if err != nil {
		t.Fatal(err)
	}
	scan := yearScan()
	scan.Natal, scan.Request.Natal = b, b.Birth
	return map[string]Report{"natal": Natal{b, o}, "compatibility": pair, "transit": transit, "scan": Scan{scan, o}}
}

func TestHostileText(t *testing.T) {
	for kind, name := range hostileNames {
		for report, r := range hostileReports(t, name) {
			t.Run(kind+"/"+report, func(t *testing.T) {
				page, err := HTML(r)
				if err != nil {
					t.Fatal(err)
				}
				checkHTML(t, page)
				text, err := Markdown(r)
				if err != nil {
					t.Fatal(err)
				}
				checkMarkdown(t, text)
				data, err := JSON(r)
				if err != nil {
					t.Fatal(err)
				}
				if !json.Valid(data) {
					t.Error("JSON is not valid")
				}
				if s, ok := r.(Scan); ok {
					data, err := ICS(s)
					if err != nil {
						t.Fatal(err)
					}
					if got := len(parseICS(t, data).events); got != len(s.Result.Events) {
						t.Errorf("%d calendar events, want %d", got, len(s.Result.Events))
					}
				}
			})
		}
	}
}

func checkHTML(t *testing.T, page []byte) {
	t.Helper()
	if !utf8.Valid(page) {
		t.Error("HTML is not UTF-8")
	}
	page = bytes.Replace(page, []byte(fontCSS()), nil, 1) // large, and checked by eye
	low := bytes.ToLower(page)
	for _, bad := range []string{"<script", "<img", "http://a\"", "zgotmplz", "%!"} {
		if bytes.Contains(low, []byte(bad)) {
			t.Errorf("HTML contains %q", bad)
		}
	}
	// Every element that is opened is closed again.
	for _, tag := range []string{"section", "table", "tbody", "tr", "td", "div", "svg", "g", "text", "h1", "h2", "dl"} {
		opened := len(regexp.MustCompile(`<`+tag+`[\s>]`).FindAll(page, -1))
		if closed := bytes.Count(page, []byte("</"+tag+">")); opened != closed {
			t.Errorf("%d <%s> opened, %d closed", opened, tag, closed)
		}
	}
	// Nothing is loaded from anywhere.
	if m := regexp.MustCompile(`(?i)<[^<>]*\s(src|href)\s*=|@import|url\(`).Find(page); m != nil {
		t.Errorf("HTML loads something: %q", m)
	}
}

var unescapedPipe = regexp.MustCompile(`(^|[^\\])\|`)

func checkMarkdown(t *testing.T, text []byte) {
	t.Helper()
	if !utf8.Valid(text) || bytes.ContainsAny(text, "\r\x00\x1b") {
		t.Error("Markdown has broken characters")
	}
	if bytes.ContainsAny(text, "<>") {
		t.Error("Markdown lets HTML through")
	}
	width := 0
	for _, l := range strings.Split(string(text), "\n") {
		if !strings.HasPrefix(l, "|") {
			width = 0
			continue
		}
		cells := len(unescapedPipe.FindAllString(strings.ReplaceAll(l, `\\`, ""), -1))
		if width != 0 && cells != width {
			t.Errorf("table row has %d pipes, want %d: %s", cells, width, l)
		}
		width = cells
	}
}

func TestContent(t *testing.T) {
	want := map[string][]string{
		"natal": {
			"# ดวงกำเนิด สมหญิง ตัวอย่างดี", "วันเสาร์ที่ 25 กรกฎาคม พ.ศ. 2535 เวลา 08:20 น.",
			"## ตำแหน่งดาว", "| ดาว | ราศี | องศา | ตรียางค์ | นวางค์ | นักษัตร | ฤกษ์ | บาท | เรือน | เจ้าเรือน | มาตรฐาน |",
			"## โยคและเกณฑ์", "## มุมสัมพันธ์", "## มหาทศา", "## ทักษา", "เกิดวันเสาร์", "กาลกิณี",
		},
		"compatibility": {
			"# ดวงสมพงษ์ สมชาย กล้าทดสอบ กับ สมหญิง ตัวอย่างดี", "## เกณฑ์สมพงศ์", "คนที่ 1 คือ สมชาย กล้าทดสอบ",
			"ลัคนาสมพงศ์", "จันทร์สมพงศ์", "ตนุลัคน์ร่วมลัคนา", "กดุมภะร่วมลัคนา", "จันทร์ร่วมนวางค์",
			"## ตำแหน่งดาวของ สมชาย กล้าทดสอบ", "## ตำแหน่งดาวของ สมหญิง ตัวอย่างดี", "## มุมระหว่างสองดวง",
		},
		"transit": {
			"วันพฤหัสบดีที่ 24 ธันวาคม พ.ศ. 2569 เวลา 09:30 น.", "เรือนและเจ้าเรือนนับจากลัคนากำเนิด",
			"| มหาทศา | ราหู แทรกจันทร์ |", "| ทักษาจร | อายุย่าง 35 ดาวพุธ ตกภูมิกาลกิณี |", "## มุมถึงดวงกำเนิด",
		},
		"scan": {"1 ม.ค. 2570 ถึง 1 ม.ค. 2571", "## ลำดับเหตุการณ์", "### มกราคม 2570", "### ธันวาคม 2570", "ย้ายจาก", "เริ่มพักร", "เลิกพักร"},
	}
	for name, r := range reports(t, Options{}) {
		text, err := Markdown(r)
		if err != nil {
			t.Fatal(name, err)
		}
		checkMarkdown(t, text)
		page, err := HTML(r)
		if err != nil {
			t.Fatal(name, err)
		}
		checkHTML(t, page)
		for _, w := range want[name] {
			if !strings.Contains(string(text), w) {
				t.Errorf("%s: Markdown lacks %q", name, w)
			}
		}
		for _, both := range [][]byte{text, page} {
			if strings.Contains(string(both), "อินทภาส") || strings.Contains(string(both), "บาทจันทร์") {
				t.Errorf("%s mentions a feature the app does not have", name)
			}
		}
	}
}

// JSON has the poison decanates of the moving planets too, not only of the birth.
func TestPoisonInJSON(t *testing.T) {
	all := reports(t, Options{})
	transit, events := all["transit"].(Transit), all["scan"].(Scan)
	var file struct {
		Placements []model.Placement `json:"placements"`
		Result     model.ScanResult  `json:"result"`
	}
	for _, r := range []Report{transit, events} {
		data, err := JSON(r)
		if err != nil {
			t.Fatal(err)
		}
		if err := json.Unmarshal(data, &file); err != nil {
			t.Fatal(err)
		}
	}
	got := file.Placements
	for _, e := range file.Result.Events {
		got = append(got, e.Transit)
	}
	if len(got) != len(transit.Placements)+len(events.Result.Events) {
		t.Fatalf("%d placements", len(got))
	}
	for _, p := range got {
		if want := chart.Poison(p.Longitude); p.Poison != want {
			t.Errorf("%s at %v: %q, want %q", p.Body, p.Longitude, p.Poison, want)
		}
	}
}

// The planet table must say what the chart says, row by row.
func TestPlanetTableMatchesChart(t *testing.T) {
	c := chartOf(t, somying)
	tab := natalTable(c, Options{})
	rows := tab.Groups[0].Rows
	if len(rows) != 11 {
		t.Fatalf("%d rows", len(rows))
	}
	for i, p := range c.D1.Placements {
		cells := rows[i].Cells
		want := []string{
			chart.BodyName(p.Body), chart.SignName(p.Sign), degrees(p.DegreeInSign),
			chart.SignName(c.D3.Placements[i].Sign), chart.SignName(c.D9.Placements[i].Sign),
			chart.NakshatraName(p.Nakshatra), chart.RerkName(p.Nakshatra), fmt.Sprint(p.Pada), chart.HouseName(p.House),
		}
		for j, w := range want {
			if cells[j].Text != w {
				t.Errorf("%s column %s = %q, want %q", p.Body, tab.Head[j], cells[j].Text, w)
			}
		}
		if got, want := cells[3].Note, chart.Poison(p.Longitude); got != want {
			t.Errorf("%s poison %q, want %q", p.Body, got, want)
		}
		if got := len(cells[9].List); got != len(p.Lordships) {
			t.Errorf("%s has %d lordships, want %d", p.Body, got, len(p.Lordships))
		}
		if !reflect.DeepEqual(cells[10].List, p.Dignities) {
			t.Errorf("%s dignities %v, want %v", p.Body, cells[10].List, p.Dignities)
		}
	}
}

// The first page of a birth chart shows the birth data, the dial, the three wheels
// and the Taksa together.
func TestNatalCover(t *testing.T) {
	cover := func(o Options) string {
		page, err := HTML(reports(t, o)["natal"])
		if err != nil {
			t.Fatal(err)
		}
		_, rest, _ := strings.Cut(string(page), `<div class="cover">`)
		first, _, _ := strings.Cut(rest, `<section data-part="planetTable">`)
		return first
	}
	has := func(page, what string, want bool) {
		t.Helper()
		if strings.Contains(page, what) != want {
			t.Errorf("%s on the first page: %v", what, !want)
		}
	}
	all := cover(Options{})
	for _, x := range []string{"<h1", "สถานที่เกิด", "จักรราศีวิภาค", "ราศีจักร", "ตรียางค์จักร", "นวางค์จักร", "ทักษา"} {
		has(all, x, true)
	}
	for _, p := range chartOf(t, somying).Taksa.Places {
		has(all, ">"+p.Name+"</text>", true)
	}
	has(cover(Options{Sections: []Section{SectionWheels, SectionPlanetTable}}), `aria-label="ทักษา"`, false)
	has(cover(Options{Sections: []Section{SectionBasicInfo, SectionPlanetTable}}), "<h1", false) // no wheels, no cover
}

func TestTransitHousesFromNatalLagna(t *testing.T) {
	r := reports(t, Options{})["transit"].(Transit)
	if r.Natal.D1.LagnaSign == r.Moment.D1.LagnaSign {
		t.Fatal("the example needs two different lagnas")
	}
	for _, p := range r.Placements {
		if want := (p.Sign-r.Natal.D1.LagnaSign+12)%12 + 1; p.House != want {
			t.Errorf("%s in house %d, want %d", p.Body, p.House, want)
		}
		if p.Body == model.Lagna {
			t.Error("the lagna of the moment must not appear")
		}
	}
}

// The old app showed the transit 12 hours early.
func TestTransitTimes(t *testing.T) {
	abroad := model.BirthData{Name: "x", Year: 2026, Month: 7, Day: 4, Hour: 23, Minute: 15,
		Lat: 40.7128, Lon: -74.006, Place: "นิวยอร์ก", Timezone: "America/New_York"}
	r, err := NewTransit(chartOf(t, somying), chartOf(t, abroad), 0, Options{Generated: generated})
	if err != nil {
		t.Fatal(err)
	}
	text, err := Markdown(r)
	if err != nil {
		t.Fatal(err)
	}
	for _, w := range []string{
		"วันเสาร์ที่ 4 กรกฎาคม พ.ศ. 2569 เวลา 23:15 น.", "UTC-04:00",
		"วันอาทิตย์ที่ 5 กรกฎาคม พ.ศ. 2569 เวลา 10:15 น.", // the same moment in Bangkok
	} {
		if !strings.Contains(string(text), w) {
			t.Errorf("Markdown lacks %q", w)
		}
	}
}

func TestOptions(t *testing.T) {
	headings := map[Section]string{
		SectionPlanetTable: "## ตำแหน่งดาว", SectionYogas: "## โยคและเกณฑ์", SectionAspects: "## มุมสัมพันธ์",
		SectionDasha: "## มหาทศา", SectionTaksa: "## ทักษา", SectionWheels: "| ราศี | ราศีจักร |", SectionBasicInfo: "| สถานที่เกิด |",
	}
	for only := range headings {
		text, err := Markdown(reports(t, Options{Sections: []Section{only}})["natal"])
		if err != nil {
			t.Fatal(err)
		}
		for s, h := range headings {
			if strings.Contains(string(text), h) != (s == only) {
				t.Errorf("only %s: heading %q is wrong", only, h)
			}
		}
	}

	tab := natalTable(chartOf(t, somying), Options{Columns: []Column{ColumnHouse, ColumnDegrees}})
	if want := []string{"ดาว", "องศา", "เรือน"}; !reflect.DeepEqual(tab.Head, want) {
		t.Errorf("columns %v, want %v", tab.Head, want)
	}

	for name, r := range reports(t, Options{Sections: []Section{}, Columns: []Column{}}) {
		page, err := HTML(r)
		if err != nil {
			t.Fatal(name, err)
		}
		checkHTML(t, page)
		text, err := Markdown(r)
		if err != nil {
			t.Fatal(name, err)
		}
		if name != "scan" && !strings.Contains(string(text), "ไม่ได้เลือกหัวข้อ") {
			t.Errorf("%s with no sections does not say so", name)
		}
	}
}

func TestBadInput(t *testing.T) {
	good := chartOf(t, somying)
	noZone, badSign, badDegree := good, good, good
	noZone.Birth.Timezone = ""
	badSign.D9.Placements = append([]model.Placement{}, good.D9.Placements...)
	badSign.D9.Placements[3].Sign = 13
	badDegree.D1.Placements = append([]model.Placement{}, good.D1.Placements...)
	badDegree.D1.Placements[3].DegreeInSign = 30
	badEvent := yearScan()
	badEvent.Events = []model.TransitEvent{{}}
	for name, r := range map[string]Report{
		"empty chart":     Natal{},
		"no timezone":     Natal{Chart: noZone},
		"bad sign":        Natal{Chart: badSign},
		"bad degree":      Natal{Chart: badDegree},
		"unknown section": Natal{good, Options{Sections: []Section{"x"}}},
		"unknown column":  Natal{good, Options{Columns: []Column{"x"}}},
		"empty scan":      Scan{},
		"bad event":       Scan{Result: badEvent},
		"empty transit":   Transit{},
		"empty pair":      Compatibility{},
	} {
		if _, err := HTML(r); KindOf(err) != BadInput {
			t.Errorf("%s: HTML error %v", name, err)
		}
		if _, err := Markdown(r); KindOf(err) != BadInput {
			t.Errorf("%s: Markdown error %v", name, err)
		}
		FileName(r, FormatPDF) // must not panic
	}
	if _, err := JSON(Natal{}); KindOf(err) != BadInput {
		t.Errorf("JSON of an empty chart: %v", err)
	}
}

// Missing parts are said in words, not left as an empty table.
func TestMissingParts(t *testing.T) {
	c := chartOf(t, somying)
	c.Taksa, c.Dashas, c.D1.Yogas, c.D1.Aspects = nil, nil, nil, nil
	text, err := Markdown(Natal{Chart: c})
	if err != nil {
		t.Fatal(err)
	}
	for _, w := range []string{"ไม่มีข้อมูลทักษา", "ไม่มีข้อมูลมหาทศา", "ไม่พบโยคในดวงนี้", "ไม่มีดาวทำมุมกัน"} {
		if !strings.Contains(string(text), w) {
			t.Errorf("Markdown lacks %q", w)
		}
	}
	empty := yearScan()
	empty.Events = nil
	text, err = Markdown(Scan{Result: empty})
	if err != nil || !strings.Contains(string(text), "ไม่พบเหตุการณ์ในช่วงเวลานี้") {
		t.Errorf("a scan without events: %v", err)
	}
	if _, err := ICS(Scan{Result: empty}); KindOf(err) != NoEvents {
		t.Errorf("a calendar without events: %v", err)
	}
}

func taksaOf(t *testing.T, r Scan) scanTaksa {
	t.Helper()
	s, err := r.taksa()
	if err != nil {
		t.Fatal(err)
	}
	return s
}

// The birth chart that a scan refers to stands before what refers to it.
func TestScanOrder(t *testing.T) {
	text, err := Markdown(Scan{Result: yearScan()})
	if err != nil {
		t.Fatal(err)
	}
	last := -1
	for _, h := range []string{"## ดวงกำเนิดที่ใช้อ้างอิง", "## ตำแหน่งดาวกำเนิด", "## ทักษาในช่วงนี้", "## ลำดับเหตุการณ์"} {
		at := strings.Index(string(text), h)
		if at <= last {
			t.Errorf("%q is at %d, after %d wanted", h, at, last)
		}
		last = at
	}
}

// The section and the column of the Taksa come and go together.
func TestTaksaOfScan(t *testing.T) {
	with := []string{
		"## ทักษาในช่วงนี้", "| ภูมิทักษา |",
		"| 25 ก.ค. 2569 | ทักษาจร อายุย่าง 35 (มีผลอยู่แล้วเมื่อเริ่มช่วงนี้) | ๔ พุธ | กาลกิณี |", // already running
		"**๕ ทักษาจร อายุย่าง 36 เปลี่ยนเป็นพฤหัสบดี**",
	}
	for _, o := range []Options{{}, {Sections: []Section{SectionTaksa}}, {Sections: []Section{}}} {
		text, err := Markdown(Scan{yearScan(), o})
		if err != nil {
			t.Fatal(err)
		}
		checkMarkdown(t, text)
		for _, w := range with {
			if strings.Contains(string(text), w) != o.has(SectionTaksa) {
				t.Errorf("sections %v: %q is wrong", o.Sections, w)
			}
		}
	}

	// On her birthday the places move on: Mercury leaves บริวารจร to Jupiter.
	s := taksaOf(t, Scan{Result: yearScan()})
	birthday := s.birth.AddDate(35, 0, 0)
	for at, want := range map[time.Time]string{birthday.Add(-time.Minute): "เดิมกาลกิณี จรบริวาร", birthday: "เดิมกาลกิณี จรมนตรี"} {
		if got := strings.Join(s.places(model.Mercury, at), " "); got != want {
			t.Errorf("Mercury at %v: %q, want %q", at, got, want)
		}
	}
	if got := s.places(model.Ketu, birthday); len(got) != 0 {
		t.Errorf("Ketu has the places %v", got)
	}

	bare := yearScan()
	bare.Natal.Taksa = nil
	for _, f := range []Format{FormatMarkdown, FormatJSON, FormatICS} {
		data, err := Bytes(t.Context(), Scan{Result: bare}, f)
		if err != nil || strings.Contains(string(data), "ภูมิทักษา") {
			t.Errorf("%s without a Taksa: %v", f, err)
		}
	}
}

func TestJSONRoundTrip(t *testing.T) {
	head := func(report string) FileHeader {
		return FileHeader{FormatName, FormatVersion, report, generated}
	}
	details := func(c model.Chart) ChartDetails {
		d, err := detailsOf(c)
		if err != nil {
			t.Fatal(err)
		}
		return d
	}
	for name, r := range reports(t, Options{Sections: []Section{}}) { // JSON is complete anyway
		data, err := JSON(r)
		if err != nil {
			t.Fatal(name, err)
		}
		var got, want any
		switch r := r.(type) {
		case Natal:
			got, want = &NatalFile{}, &NatalFile{head(name), r.Chart, details(r.Chart)}
		case Compatibility:
			got, want = &CompatibilityFile{}, &CompatibilityFile{head(name), r.A, r.B, r.Rules, r.Aspects, details(r.A), details(r.B)}
		case Transit:
			got, want = &TransitFile{}, &TransitFile{head(name), r.Natal, r.Moment, r.Placements, r.Aspects, details(r.Natal)}
		case Scan:
			got, want = &ScanFile{}, &ScanFile{head(name), r.Result, taksaOf(t, r).changes}
		}
		d := json.NewDecoder(bytes.NewReader(data))
		d.DisallowUnknownFields()
		if err := d.Decode(got); err != nil {
			t.Fatal(name, err)
		}
		if !reflect.DeepEqual(got, want) {
			t.Errorf("%s changed on the way through JSON", name)
		}
	}
	data, _ := JSON(Natal{chartOf(t, named(somying, hostileNames["script"])), Options{}})
	var f NatalFile
	if err := json.Unmarshal(data, &f); err != nil || f.Chart.Birth.Name != hostileNames["script"] {
		t.Errorf("name came back as %q (%v)", f.Chart.Birth.Name, err)
	}
	if !bytes.Contains(data, []byte(`"moment": "1992-07-25T01:20:00Z"`)) {
		t.Error("the moment is not a CE ISO time")
	}
}

func TestText(t *testing.T) {
	for in, want := range map[float64]string{
		0: "0°00′", 29.9999999999: "29°59′", 12.5: "12°30′", 4.99999999999: "5°00′", 0.0166: "0°00′",
	} {
		if got := degrees(in); got != want {
			t.Errorf("degrees(%v) = %s, want %s", in, got, want)
		}
	}
	if got := shorten("น้ำผึ้ง", 2); got != "น้ำผึ้…" {
		t.Errorf("shorten = %q", got)
	}
	if got := shorten("สั้น", 24); got != "สั้น" {
		t.Errorf("shorten = %q", got)
	}
	for n := 3; n < 60; n++ {
		s := "กิ่ง👩‍👧น้ำผู้ใหญ่abc"
		i := cutPoint(s, n)
		if n >= len(s) {
			continue
		}
		if i > n || i <= 0 || !utf8.ValidString(s[:i]) || !utf8.ValidString(s[i:]) {
			t.Errorf("cutPoint(%d) = %d", n, i)
		}
	}
	if got := [2]int{fullYears(date(2000, 2, 29), date(2023, 2, 28)), fullYears(date(2000, 2, 29), date(2023, 3, 1))}; got != [2]int{22, 23} {
		t.Errorf("fullYears = %v", got)
	}
	var none []string
	for i := 1; i <= 27; i++ {
		none = append(none, chart.RerkName(i))
	}
	if none[0] != "ทลิทโท" || none[8] != "สมโณ" || none[9] != "ทลิทโท" || none[26] != "สมโณ" {
		t.Error("the nine ฤกษ์ do not repeat over the 27 nakshatras")
	}
}

func date(y, m, d int) time.Time { return time.Date(y, time.Month(m), d, 0, 0, 0, 0, time.UTC) }

// The file says what the screen shows: ทักษาเสวยอายุ, and the yogas and aspects
// of the other two wheels.
func TestNatalShowsEverything(t *testing.T) {
	c := chartOf(t, somying)
	md := func(o Options) string {
		o.Generated = generated
		text, err := Markdown(Natal{c, o})
		if err != nil {
			t.Fatal(err)
		}
		checkMarkdown(t, text)
		page, err := HTML(Natal{c, o})
		if err != nil {
			t.Fatal(err)
		}
		checkHTML(t, page)
		return string(text)
	}
	all := md(Options{})
	for _, w := range []string{
		// Saturday: Saturn has 10 years, then Jupiter 19 and Rahu 12. The person
		// is 34 years and 5 months old.
		"## ทักษาเสวยอายุ", "| ๗ เสาร์ | 25 ก.ค. 2535 | 24 ก.ค. 2545 | 0–10 ปี |",
		"| **๘ ราหู (ขณะนี้)** | **25 ก.ค. 2564** | **24 ก.ค. 2576** | **29–41 ปี** |",
		"| ดาวแทรก | อายุที่เริ่ม |", "| **๒ จันทร์ (ขณะนี้)** | **33 ปี 4 เดือน** |",
		"### นวางค์จักร", "### ตรียางค์จักร",
		"| ปัสวะเกณฑ์ | จันทร์, อังคาร | กัมมะ | ส่งเสริม |", // D3, two yogas in one row
		"| ตนุลัคน์สถิตกดุมภะ | พุธ | กดุมภะ | ส่งเสริม |",   // D9
	} {
		if !strings.Contains(all, w) {
			t.Errorf("Markdown lacks %q", w)
		}
	}
	aspects := md(Options{Sections: []Section{SectionAspects}})
	for _, d := range []model.Division{c.D3, c.D9} {
		for _, a := range d.Aspects {
			if w := chart.BodyName(a.A) + "–" + chart.BodyName(a.B) + " " + degrees(a.Orb); !strings.Contains(aspects, w) {
				t.Errorf("%s: the aspects lack %q", d.Name, w)
			}
		}
		yogas := md(Options{Sections: []Section{SectionYogas}})
		for _, y := range d.Yogas {
			if !strings.Contains(yogas, "| "+y.Name+" | ") {
				t.Errorf("%s: the yogas lack %q", d.Name, y.Name)
			}
		}
	}

	// Nothing about wheels that have none.
	c.D3.Yogas, c.D9.Yogas, c.D3.Aspects, c.D9.Aspects = nil, nil, nil, []model.Aspect{}
	if text := md(Options{Sections: []Section{SectionYogas, SectionAspects}}); strings.Contains(text, "### นวางค์จักร") || strings.Contains(text, "### ตรียางค์จักร") {
		t.Error("an empty wheel has a heading")
	}
}

func TestExactAge(t *testing.T) {
	birth := time.Date(1992, 2, 29, 8, 20, 0, 0, time.UTC)
	for now, want := range map[time.Time][2]float64{
		birth.Add(-time.Hour): {-1, -1},
		birth:                 {0, 0},
		time.Date(1993, 2, 28, 9, 0, 0, 0, time.UTC): {0.99, 0.999},
		time.Date(1993, 3, 1, 8, 20, 0, 0, time.UTC): {1, 1},
		time.Date(2002, 8, 31, 0, 0, 0, 0, time.UTC): {10.49, 10.51},
	} {
		if got := exactAge(birth, now); got < want[0] || got > want[1] {
			t.Errorf("%s: %f, want %v", now, got, want)
		}
	}
	for age, want := range map[float64]string{0: "0 ปี 0 เดือน", 33.0 + 1.0/3: "33 ปี 4 เดือน", 10: "10 ปี 0 เดือน", 1.9999999999: "2 ปี 0 เดือน"} {
		if got := yearsAndMonths(age); got != want {
			t.Errorf("%f: %s, want %s", age, got, want)
		}
	}
}
