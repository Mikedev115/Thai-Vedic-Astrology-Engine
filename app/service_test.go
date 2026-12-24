package main

import (
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"reflect"
	"slices"
	"strings"
	"sync"
	"testing"
	"time"
	"unicode"

	"aetoxastro/internal/engine"
	"aetoxastro/internal/export"
	"aetoxastro/internal/model"
	"aetoxastro/internal/scan"
	"aetoxastro/internal/store"
	"aetoxastro/internal/view"
)

// Everyone here is invented. The first moment is one of those compared with
// MyHora in internal/engine.
var (
	somchai = model.BirthData{
		Name: "สมชาย กล้าทดสอบ", Year: 1988, Month: 3, Day: 10, Hour: 6, Minute: 30,
		Lat: 16.2067, Lon: 104.555, Place: "เลิงนกทา", Timezone: "Asia/Bangkok",
	}
	somying = model.BirthData{
		Name: "สมหญิง ตัวอย่างดี", Year: 1992, Month: 7, Day: 25, Hour: 8, Minute: 20,
		Lat: 18.79, Lon: 98.984, Place: "เมืองเชียงใหม่", Timezone: "Asia/Bangkok",
	}
	morning = time.Date(2026, 12, 24, 2, 30, 0, 0, time.UTC)
)

// fakeDesktop stands in for the window.
type fakeDesktop struct {
	mu     sync.Mutex
	events []float64
	onEmit func(done float64)

	save             func(folder, name string, filter fileFilter) (string, error)
	opened, revealed []string

	answer answer
	asked  []string
	onAsk  func()

	progress   []float64 // of an update
	onProgress func()
	quits      int
}

func (d *fakeDesktop) quit() { d.quits++ }

func (d *fakeDesktop) emit(event string, data any) {
	if event == "update:progress" {
		d.mu.Lock()
		d.progress = append(d.progress, data.(float64))
		d.mu.Unlock()
		if d.onProgress != nil {
			d.onProgress()
		}
		return
	}
	if event != "scan:progress" {
		panic("unknown event " + event)
	}
	d.mu.Lock()
	d.events = append(d.events, data.(float64))
	d.mu.Unlock()
	if d.onEmit != nil {
		d.onEmit(data.(float64))
	}
}

func (d *fakeDesktop) askSave(folder, name string, filter fileFilter) (string, error) {
	return d.save(folder, name, filter)
}

func (d *fakeDesktop) ask(title, text string) (answer, error) {
	d.asked = append(d.asked, title+"\n"+text)
	if d.onAsk != nil {
		d.onAsk()
	}
	return d.answer, nil
}

func (d *fakeDesktop) open(path string) error {
	d.opened = append(d.opened, path)
	return nil
}

func (d *fakeDesktop) reveal(path string) error {
	d.revealed = append(d.revealed, path)
	return nil
}

// testApp has its data, and what it takes for the data of the user, in a
// temporary folder.
func testApp(t *testing.T) (*App, *fakeDesktop) {
	t.Helper()
	t.Setenv("APPDATA", t.TempDir())
	temp := t.TempDir() // closing the app also looks for leftovers there
	t.Setenv("TEMP", temp)
	t.Setenv("TMP", temp)
	path, err := store.DefaultPath()
	if err != nil {
		t.Fatal(err)
	}
	d := &fakeDesktop{}
	a := newApp(filepath.Dir(path), d)
	t.Cleanup(func() { // on a busy computer Edge keeps a file for a moment after its end
		for range 150 {
			if os.RemoveAll(filepath.Join(a.dir, "Export")) == nil {
				return
			}
			time.Sleep(100 * time.Millisecond)
		}
	})
	t.Cleanup(a.shutdown)
	return a, d
}

func logText(t *testing.T, a *App) string {
	t.Helper()
	data, err := os.ReadFile(a.log.path)
	if err != nil && !errors.Is(err, os.ErrNotExist) {
		t.Fatal(err)
	}
	return string(data)
}

func with(b model.BirthData, change func(*model.BirthData)) model.BirthData {
	change(&b)
	return b
}

func TestNames(t *testing.T) {
	a, _ := testApp(t)
	n, err := a.Names()
	if err != nil {
		t.Fatal(err)
	}
	if len(n.Signs) != 12 || len(n.Houses) != 12 || len(n.Nakshatras) != 27 || len(n.Rerks) != 9 {
		t.Errorf("wrong number of names: %+v", n)
	}
	for i, b := range model.Planets {
		if want := []string{"๑", "๒", "๓", "๔", "๕", "๖", "๗", "๘", "๙", "๐"}[i]; n.Numerals[b] != want || n.Bodies[b] == "" {
			t.Errorf("%s: %q %q", b, n.Numerals[b], n.Bodies[b])
		}
	}
	if n.Numerals[model.Lagna] != "ลั" || len(n.Bodies) != 14 || len(n.Numerals) != 14 {
		t.Errorf("bodies %v, numerals %v", n.Bodies, n.Numerals)
	}
	for i, b := range model.Extras {
		if want := []string{"น", "พ", "ท"}[i]; n.Numerals[b] != want || n.Bodies[b] == "" {
			t.Errorf("%s: %q %q", b, n.Numerals[b], n.Bodies[b])
		}
	}
	checkFilled(t, "Names", n)
}

// The longitudes are those of MyHora. The marks are worked out by hand from them
// and the owner's table of standards, which is not the one MyHora uses.
func TestRowsAgainstMyHora(t *testing.T) {
	a, _ := testApp(t)
	v, err := a.Read(somchai)
	if err != nil {
		t.Fatal(err)
	}
	want := []string{
		"ลั ลัคนา กุมภ์ 29°58′ ตนุ:",
		"๑ อาทิตย์ กุมภ์ 25°57′ ตนุ: ประ/weak ตนุเศษ/plain เรือนเกณฑ์/plain",
		"๒ จันทร์ พิจิก 11°19′ กัมมะ: นิจ/weak เรือนเกณฑ์/plain",
		"๓ อังคาร ธนู 17°40′ ลาภะ:",
		"๔ พุธ กุมภ์ 1°17′ ตนุ: เรือนเกณฑ์/plain",
		"๕ พฤหัสบดี เมษ 6°54′ สหัชชะ: ราชาโชค/strong",
		"๖ ศุกร์ เมษ 8°39′ สหัชชะ: ประ/weak",
		"๗ เสาร์ ธนู 4°39′ ลาภะ: มหาจักร/strong",
		"๘ ราหู กุมภ์ 29°12′ ตนุ: เกษตร/strong ตนุลัคน์/plain เรือนเกณฑ์/plain",
		"๙ เกตุ สิงห์ 4°28′ ปัตนิ: เรือนเกณฑ์/plain",
		"๐ มฤตยู ธนู 0°10′ ลาภะ: มหาจักร (Modern)/strong",
	}
	if len(v.Rows) != len(want) {
		t.Fatalf("%d rows", len(v.Rows))
	}
	for i, r := range v.Rows {
		got := fmt.Sprintf("%s %s %s %s %s:", r.Numeral, r.Name, r.Sign, r.Degree, r.House)
		for _, m := range r.Marks {
			got += " " + m.Text + "/" + m.Tone
		}
		if got != want[i] {
			t.Errorf("got  %s\nwant %s", got, want[i])
		}
	}
	// 325°57′ is in the 25th nakshatra, second quarter; 8°39′ of the drekkana
	// rule and the 98th navamsa.
	sun := v.Rows[1]
	if sun.Nakshatra != "บุรพภัทรบท" || sun.Rerk != "เพชฌฆาต" || sun.Pada != 2 || sun.Drekkana != "ตุลย์" || sun.Navamsa != "พฤษภ" {
		t.Errorf("Sun: %+v", sun)
	}
	for body, want := range map[model.Body]string{ // Aries 6°54′, Sagittarius 0°10′, Aquarius 25°57′ and 29°12′
		model.Jupiter: "พิษนาค", model.Uranus: "พิษนาค", model.Sun: "", model.Rahu: "",
	} {
		for _, r := range v.Rows {
			if r.Body == body && r.Poison != want {
				t.Errorf("%s: poison %q, want %q", body, r.Poison, want)
			}
		}
	}
	if len(sun.Lordships) != 1 || sun.Lordships[0] != "ปัตนิ" {
		t.Errorf("Sun rules %v", sun.Lordships)
	}
	if v.TanuSet.Body != model.Sun || len(v.LifePeriods) != 8 || v.LifePeriods[0].Body != model.Jupiter {
		t.Errorf("tanuset %+v, %d life periods", v.TanuSet, len(v.LifePeriods))
	}
	checkFilled(t, "Read", v)
}

// Every wheel as a table, checked by hand from the longitudes above.
func TestWheelTables(t *testing.T) {
	a, _ := testApp(t)
	v, err := a.Read(somchai)
	if err != nil {
		t.Fatal(err)
	}
	line := func(r view.WheelRow) string {
		out := fmt.Sprintf("%s %s %s %d %s %s:", r.Name, r.Sign, r.Degree, r.House, r.HouseName, strings.Join(r.Lords, "/"))
		for _, m := range r.Status {
			out += " " + m.Text
		}
		return strings.TrimSpace(out + " " + r.Poison)
	}
	find := func(w view.WheelTable, b model.Body) string {
		if len(w.Rows) != 14 || len(w.Houses) != 12 {
			t.Fatalf("%d rows, %d houses", len(w.Rows), len(w.Houses))
		}
		return line(w.Rows[slices.IndexFunc(w.Rows, func(r view.WheelRow) bool { return r.Body == b })])
	}
	for _, c := range []struct{ got, want string }{
		{find(v.Tables.D1, model.Lagna), "ลัคนา กุมภ์ 29°58′ 1 ตนุ เสาร์/ราหู:"},
		{find(v.Tables.D1, model.Mercury), "พุธ กุมภ์ 1°17′ 1 ตนุ เสาร์/ราหู: ปกติ"},
		{find(v.Tables.D1, model.Uranus), "มฤตยู ธนู 0°10′ 11 ลาภะ พฤหัสบดี: มหาจักร (Modern)"},
		// 6°54′ Aries is the first drekkana and the third navamsa.
		{find(v.Tables.D3, model.Jupiter), "พฤหัสบดี เมษ  7 ปัตนิ อังคาร: ราชาโชค พิษนาค"},
		{find(v.Tables.D9, model.Jupiter), "พฤหัสบดี เมถุน  1 ตนุ พุธ: ประ จุลจักร"},
	} {
		if c.got != c.want {
			t.Errorf("got  %s\nwant %s", c.got, c.want)
		}
	}
	if h := v.Tables.D1.Houses[1]; h.House != 2 || h.Name != "กดุมภะ" || h.Sign != "มีน" || !slices.Equal(h.Lords, []string{"พฤหัสบดี"}) {
		t.Errorf("second house %+v", h)
	}
	for _, w := range []view.WheelTable{v.Tables.D1, v.Tables.D3, v.Tables.D9} {
		if tenth := w.Rows[13]; tenth.Body != model.Tenth || len(tenth.Status) != 0 {
			t.Errorf("tenth lagna %+v", tenth)
		}
	}
}

// The planet table of each wheel, against the wheel itself.
func TestDividedRows(t *testing.T) {
	a, _ := testApp(t)
	v, err := a.Read(somchai)
	if err != nil {
		t.Fatal(err)
	}
	for _, w := range []struct {
		rows  []view.Row
		wheel model.Division
		table view.WheelTable
	}{{v.Rows, v.Chart.D1, v.Tables.D1}, {v.Divided.D3, v.Chart.D3, v.Tables.D3}, {v.Divided.D9, v.Chart.D9, v.Tables.D9}} {
		if len(w.rows) != len(v.Rows) {
			t.Fatalf("%s: %d rows", w.wheel.Name, len(w.rows))
		}
		for i, r := range w.rows {
			p, line := w.wheel.Placements[i], w.table.Rows[i]
			if r.Body != p.Body || r.Sign != line.Sign || r.House != line.HouseName || r.Nakshatra != v.Rows[i].Nakshatra {
				t.Errorf("%s: %+v, want %+v", w.wheel.Name, r, line)
			}
			has := func(text string) bool {
				return slices.ContainsFunc(r.Marks, func(m view.Mark) bool { return m.Text == text })
			}
			if has("เรือนเกณฑ์") != (r.Body != model.Lagna && p.House%3 == 1) || (has("ตนุเศษ") && w.wheel.Name != "D1") {
				t.Errorf("%s: %s in house %d has %v", w.wheel.Name, r.Body, p.House, r.Marks)
			}
		}
	}
	// Aries 6°54′ is in the third navamsa: Gemini, the lagna of D9.
	jupiter := v.Divided.D9[5]
	if jupiter.Sign != "เมถุน" || jupiter.House != "ตนุ" || jupiter.Poison != "" || v.Divided.D3[5].Poison != "พิษนาค" {
		t.Errorf("Jupiter in D9 %+v, in D3 %+v", jupiter, v.Divided.D3[5])
	}
	if mercury := v.Divided.D9[4]; !slices.Contains(mercury.Marks, view.Mark{Text: "ตนุลัคน์", Tone: "plain", Why: "เป็นเจ้าเรือนของราศีลัคนา (เมถุน)"}) {
		t.Errorf("Mercury rules the lagna of D9: %+v", mercury)
	}
}

// Every mark says which rule gave it, and the tables stay without reasons.
func TestReasons(t *testing.T) {
	a, _ := testApp(t)
	v, err := a.Read(somchai)
	if err != nil {
		t.Fatal(err)
	}
	why := func(r view.Row) string {
		var out []string
		for _, m := range r.Marks {
			out = append(out, m.Text+": "+m.Why)
		}
		return strings.Join(append(out, r.PoisonWhy), "|")
	}
	for _, c := range []struct {
		row  view.Row
		want string
	}{
		{v.Rows[5], "ราชาโชค: ราศีเมษเป็นราชาโชคของพฤหัสบดี|อยู่ตรียางค์ที่ 1 (0° ถึง 10°) ของราศีเมษ"},
		{v.Rows[8], "เกษตร: ราศีกุมภ์เป็นเกษตรของราหู|ตนุลัคน์: เป็นเจ้าเรือนของราศีลัคนา (กุมภ์)|เรือนเกณฑ์: อยู่เรือนที่ 1 (เรือนเกณฑ์คือ 1 4 7 10)|"},
	} {
		if got := why(c.row); got != c.want {
			t.Errorf("got  %s\nwant %s", got, c.want)
		}
	}
	for _, rows := range [][]view.Row{v.Rows, v.Divided.D3, v.Divided.D9} {
		for _, r := range rows {
			if (r.Poison == "") != (r.PoisonWhy == "") {
				t.Errorf("%s: %q because %q", r.Name, r.Poison, r.PoisonWhy)
			}
			for _, m := range r.Marks {
				if m.Why == "" {
					t.Errorf("%s: %s without a reason", r.Name, m.Text)
				}
			}
		}
	}
	for _, r := range v.Tables.D1.Rows {
		for _, m := range r.Status {
			if m.Why != "" {
				t.Errorf("table: %s has %q", r.Name, m.Why)
			}
		}
	}
}

func TestRetrogradeAndCombustMarks(t *testing.T) {
	a, _ := testApp(t)
	marksOf := func(y, mo, d, h, mi int, b model.Body) string {
		v, err := a.Read(model.BirthData{Year: y, Month: mo, Day: d, Hour: h, Minute: mi, Lat: 13.75, Lon: 100.5, Timezone: "Asia/Bangkok"})
		if err != nil {
			t.Fatal(err)
		}
		var out []string
		for _, r := range v.Rows {
			if r.Body == b {
				for _, m := range r.Marks {
					out = append(out, m.Text+"/"+m.Tone)
				}
			}
		}
		return strings.Join(out, " ")
	}
	// Mercury at 10°26′ Pisces, marked พ by MyHora.
	if got := marksOf(2024, 4, 15, 10, 0, model.Mercury); !strings.HasPrefix(got, "นิจ/weak ประ/weak พักร/plain") {
		t.Errorf("Mercury in April 2024: %s", got)
	}
	// Rahu and Ketu always go backward, which is not a mark.
	for _, b := range []model.Body{model.Rahu, model.Ketu} {
		if got := marksOf(2024, 4, 15, 10, 0, b); strings.Contains(got, "พักร") {
			t.Errorf("%s: %s", b, got)
		}
	}
	// Mars at 0°42′ Cancer, three degrees from the Sun, in Cancer in D9 too.
	if got := marksOf(1953, 7, 20, 14, 30, model.Mars); !strings.HasPrefix(got, "นิจ/weak วรโคตม/strong ดับ/weak") {
		t.Errorf("Mars in July 1953: %s", got)
	}
}

func TestCompareAndTransit(t *testing.T) {
	a, _ := testApp(t)
	c, err := a.Compare(somchai, somying)
	if err != nil {
		t.Fatal(err)
	}
	if len(c.Rules) != 5 || c.A.Chart.Birth != somchai || c.B.Chart.Birth != somying || len(c.Aspects) == 0 {
		t.Errorf("rules %+v, %d aspects", c.Rules, len(c.Aspects))
	}
	checkFilled(t, "Compare", c)

	s, err := a.TransitAt(somchai, morning)
	if err != nil {
		t.Fatal(err)
	}
	if !s.Moment.Equal(morning) || s.LagnaSign != 11 || len(s.Placements) != 10 {
		t.Errorf("%+v", s)
	}
	checkFilled(t, "TransitAt", s)
}

func TestCheckName(t *testing.T) {
	a, _ := testApp(t)
	n, err := a.CheckName("เกษม", somchai)
	if err != nil || n.FirstConsonant != "ก" || len(n.Places) != 8 {
		t.Errorf("%+v, %v", n, err)
	}
	checkFilled(t, "CheckName", n)
}

func TestPeople(t *testing.T) {
	a, _ := testApp(t)
	list, err := a.People("")
	if err != nil || list == nil || len(list) != 0 {
		t.Fatalf("empty: %v, %v", list, err)
	}
	first, err := a.SavePerson(somchai)
	if err != nil || first.ID == 0 {
		t.Fatal(first, err)
	}
	if _, err := a.SavePerson(somying); err != nil {
		t.Fatal(err)
	}
	first.Hour = 7
	if got, err := a.SavePerson(first); err != nil || got != first {
		t.Errorf("update: %+v, %v", got, err)
	}
	if list, err = a.People(""); err != nil || len(list) != 2 || list[0].Name != somying.Name {
		t.Errorf("%+v, %v", list, err)
	}
	if list, err = a.People("สมชาย"); err != nil || len(list) != 1 || list[0].Hour != 7 {
		t.Errorf("%+v, %v", list, err)
	}
	if err := a.DeletePerson(first.ID); err != nil {
		t.Error(err)
	}
	wantError(t, "delete twice", a.DeletePerson(first.ID), "ไม่พบดวงนี้ในคลัง")
	// Nothing but the save button stores a person.
	a.Read(somchai)
	a.Compare(somchai, somying)
	if list, _ = a.People(""); len(list) != 1 {
		t.Errorf("%d people after reading", len(list))
	}
}

func TestImportOld(t *testing.T) {
	a, _ := testApp(t)
	none, err := a.OldDatabases()
	if err != nil || none == nil || len(none) != 0 {
		t.Fatalf("%v, %v", none, err)
	}
	path := filepath.Join(os.Getenv("APPDATA"), "AetoxAstro", "data", "astrology.db")
	os.MkdirAll(filepath.Dir(path), 0o700)
	db, err := sql.Open("sqlite", path)
	if err != nil {
		t.Fatal(err)
	}
	_, err = db.Exec(`CREATE TABLE saved_charts (id INTEGER PRIMARY KEY, name TEXT, year INTEGER, month INTEGER,
		day INTEGER, hour INTEGER, minute INTEGER, lat REAL, lon REAL, timezone TEXT, created_at TIMESTAMP);
		INSERT INTO saved_charts VALUES
		(1, 'ก', 1990, 1, 2, 3, 4, 13.75, 100.5, 'Asia/Bangkok', '2026-01-01 00:00:00'),
		(2, 'ข', 2533, 1, 2, 3, 4, 13.75, 100.5, '', '2026-01-01 00:00:00'),
		(3, 'ค', 1990, 2, 30, 3, 4, 13.75, 100.5, 'Asia/Bangkok', '2026-01-01 00:00:00'),
		(4, 'ง', 1990, 2, NULL, 3, 4, 13.75, 100.5, 'Asia/Bangkok', '2026-01-01 00:00:00')`)
	if err = errors.Join(err, db.Close()); err != nil {
		t.Fatal(err)
	}
	found, err := a.OldDatabases()
	if err != nil || len(found) != 1 || found[0] != path {
		t.Fatalf("%v, %v", found, err)
	}
	r, err := a.ImportOld(path)
	if err != nil || r.Imported != 2 || len(r.Skipped) != 2 || len(r.Adjusted) != 2 {
		t.Fatalf("%+v, %v", r, err)
	}
	for _, n := range append(r.Skipped, r.Adjusted...) {
		if !thai(n.Reason) || n.Reason == "มีการปรับข้อมูลเดิม กรุณาตรวจสอบ" || n.Reason == msgGeneral {
			t.Errorf("reason %q", n.Reason)
		}
	}
	if r.Adjusted[0].Reason != "ปี 2533 ในไฟล์เดิมนับเป็น พ.ศ. ตรงกับ ค.ศ. 1990 กรุณาตรวจสอบ" {
		t.Error(r.Adjusted[0].Reason)
	}
	r, err = a.ImportOld(path)
	if err != nil || r.Imported != 0 || r.Present != 2 {
		t.Errorf("again: %+v, %v", r, err)
	}
	checkFilled(t, "ImportOld", r)
	_, err = a.ImportOld(filepath.Join(t.TempDir(), "other.db"))
	wantError(t, "another file", err, "ไม่พบฐานข้อมูล")
	if err := os.WriteFile(path, []byte(strings.Repeat("x", 4096)), 0o600); err != nil {
		t.Fatal(err)
	}
	_, err = a.ImportOld(path)
	wantError(t, "damaged", err, "ฐานข้อมูลเดิม: ")
}

func TestPlaces(t *testing.T) {
	a, _ := testApp(t)
	got, err := a.Places("เชียงใหม่")
	if err != nil || len(got) == 0 || got[0] != (Place{"เมืองเชียงใหม่", "เชียงใหม่", 18.79, 98.985, "Asia/Bangkok"}) {
		t.Errorf("%+v, %v", got, err)
	}
	all, err := a.AllPlaces()
	if err != nil || len(all) != 928 || all[0].Province != "กรุงเทพมหานคร" {
		t.Errorf("%d places, %v", len(all), err)
	}
	if got, err := a.Places("ไม่มีที่นี่"); err != nil || got == nil || len(got) != 0 {
		t.Errorf("%+v, %v", got, err)
	}
	if got, _ := a.Places("เมือง"); len(got) != 20 {
		t.Errorf("%d places", len(got))
	}
	_, err = a.PlacesOnline("  ")
	wantError(t, "no text", err, "กรุณาพิมพ์ชื่อสถานที่")
}

func TestErrorTexts(t *testing.T) {
	a, d := testApp(t)
	d.save = func(string, string, fileFilter) (string, error) { t.Error("asked for a file"); return "", nil }
	long := strings.Repeat("ก", 201)
	readErr := func(change func(*model.BirthData)) error {
		_, err := a.Read(with(somchai, change))
		return err
	}
	scanErr := func(change func(*model.ScanRequest)) error {
		req := model.ScanRequest{Natal: somchai, From: morning, To: morning.AddDate(1, 0, 0), Bodies: []model.Body{model.Sun}}
		change(&req)
		_, err := a.Scan(req)
		return err
	}
	exportErr := func(req ExportRequest) error {
		_, err := a.Export(req)
		return err
	}
	_, compareErr := a.Compare(somchai, with(somying, func(b *model.BirthData) { b.Month = 13 }))
	_, transitErr := a.TransitAt(somchai, time.Time{})
	_, natalErr := a.TransitAt(with(somchai, func(b *model.BirthData) { b.Timezone = "" }), morning)
	_, nameErr := a.CheckName(" ", somchai)
	_, longErr := a.CheckName(long, somchai)
	_, saveErr := a.SavePerson(with(somchai, func(b *model.BirthData) { b.Name = " " }))
	saved, _ := a.SavePerson(somchai)
	other, _ := a.SavePerson(somying)
	_, twiceErr := a.SavePerson(with(saved, func(b *model.BirthData) { b.ID = other.ID }))
	for name, c := range map[string]struct {
		err  error
		want string
	}{
		"day":            {readErr(func(b *model.BirthData) { b.Day = 32 }), "วันที่หรือเวลาไม่ถูกต้อง"},
		"year":           {readErr(func(b *model.BirthData) { b.Year = 2531 }), "พ.ศ. 2143 ถึง 2943"},
		"zone":           {readErr(func(b *model.BirthData) { b.Timezone = "x" }), "เขตเวลา"},
		"place":          {readErr(func(b *model.BirthData) { b.Lat = 95 }), "พิกัด"},
		"no such time":   {readErr(func(b *model.BirthData) { b.Year, b.Month, b.Day, b.Hour, b.Minute = 1920, 4, 1, 0, 5 }), "ไม่มีอยู่จริง"},
		"long name":      {readErr(func(b *model.BirthData) { b.Name = long }), "ยาวเกินไป"},
		"second chart":   {compareErr, "ดวงที่สอง: วันที่หรือเวลาไม่ถูกต้อง"},
		"transit time":   {transitErr, "พ.ศ. 2143"},
		"transit natal":  {natalErr, "ดวงกำเนิด: ไม่รู้จักเขตเวลา"},
		"no name":        {nameErr, "กรุณาใส่ชื่อ"},
		"long check":     {longErr, "ยาวเกินไป"},
		"save no name":   {saveErr, "กรุณาใส่ชื่อ"},
		"save duplicate": {twiceErr, "อยู่ในคลังแล้ว"},
		"scan order":     {scanErr(func(r *model.ScanRequest) { r.To = r.From }), "วันสิ้นสุด"},
		"scan length":    {scanErr(func(r *model.ScanRequest) { r.To = r.From.AddDate(130, 0, 0) }), "ไม่เกิน 120 ปี"},
		"scan nobody":    {scanErr(func(r *model.ScanRequest) { r.Bodies = nil }), "อย่างน้อยหนึ่งดวง"},
		"scan lagna":     {scanErr(func(r *model.ScanRequest) { r.Bodies = []model.Body{model.Lagna} }), "ค้นหาไม่ได้"},
		"scan twice":     {scanErr(func(r *model.ScanRequest) { r.Bodies = []model.Body{model.Sun, model.Sun} }), "ซ้ำ"},
		"scan natal":     {scanErr(func(r *model.ScanRequest) { r.Natal.Day = 0 }), "วันที่"},
		"export format":  {exportErr(ExportRequest{Report: "natal", Format: "docx", A: somchai}), "ชนิดนี้ไม่ได้"},
		"export natal":   {exportErr(ExportRequest{Report: "natal", Format: "ics", A: somchai}), "ชนิดนี้ไม่ได้"},
		"export report":  {exportErr(ExportRequest{Report: "x", Format: "pdf", A: somchai}), "ไม่รู้จักรายงาน"},
		"export no b":    {exportErr(ExportRequest{Report: "compare", Format: "pdf", A: somchai}), "ข้อมูลดวงไม่ครบ"},
		"export no time": {exportErr(ExportRequest{Report: "transit", Format: "pdf", A: somchai}), "ข้อมูลดวงไม่ครบ"},
		"export no scan": {exportErr(ExportRequest{Report: "scan", Format: "pdf"}), "ข้อมูลดวงไม่ครบ"},
		"export empty":   {exportErr(ExportRequest{Report: "scan", Format: "ics", Scan: &model.ScanResult{}}), "ไม่มีเหตุการณ์"},
		"open":           {a.OpenFile(`C:\Windows\notepad.exe`), "เปิดได้เฉพาะไฟล์ที่ส่งออก"},
		"show":           {a.ShowInFolder(`C:\Windows`), "เปิดได้เฉพาะไฟล์ที่ส่งออก"},
	} {
		wantError(t, name, c.err, c.want)
	}
	// Every known error has its own text, also when it is wrapped.
	texts := map[string]bool{}
	for _, k := range known {
		text, _ := translate(fmt.Errorf("a: %w", k.err))
		if !thai(text) || text == msgGeneral || texts[text] {
			t.Errorf("%v gives %q", k.err, text)
		}
		texts[text] = true
	}
	for _, kind := range []export.Kind{export.BadInput, export.NoFolder, export.FileInUse, export.NoBrowser, export.TimedOut} {
		if text, _ := translate(&export.Error{Kind: kind}); !thai(text) || text == msgGeneral {
			t.Errorf("%s gives %q", kind, text)
		}
	}
	if text, unexpected := translate(errors.New("x")); text != msgGeneral || !unexpected {
		t.Error("an unknown error needs the general text and the log")
	}
}

func TestScan(t *testing.T) {
	a, d := testApp(t)
	r, err := a.Scan(model.ScanRequest{Natal: somchai, From: morning, To: morning.AddDate(1, 0, 0), Bodies: []model.Body{model.Sun, model.Mercury}})
	if err != nil || len(r.Events) < 20 {
		t.Fatalf("%d events, %v", len(r.Events), err)
	}
	if len(d.events) < 3 || len(d.events) > 102 || d.events[0] != 0 || d.events[len(d.events)-1] != 1 {
		t.Errorf("progress %v", d.events)
	}
	for i := 1; i < len(d.events); i++ {
		if d.events[i] < d.events[i-1] {
			t.Errorf("progress goes back: %v", d.events)
		}
	}
	checkFilled(t, "Scan", r)
	a.CancelScan() // nothing runs; must not stop the next one
	if _, err := a.Scan(model.ScanRequest{Natal: somchai, From: morning, To: morning.AddDate(0, 2, 0), Bodies: []model.Body{model.Sun}}); err != nil {
		t.Error(err)
	}
}

// The sky without anybody's chart: the same positions, and nothing that needs a
// lagna.
func TestSky(t *testing.T) {
	a, d := testApp(t)
	sky, err := a.SkyAt(morning)
	if err != nil {
		t.Fatal(err)
	}
	checkFilled(t, "SkyAt", sky)
	natal, err := a.TransitAt(somchai, morning)
	if err != nil {
		t.Fatal(err)
	}
	for i, p := range sky.Placements {
		if p.House != 0 || len(p.Lordships) != 0 {
			t.Errorf("%s has a house without a lagna", p.Body)
		}
		if p.Position != natal.Placements[i].Position || p.Nakshatra != natal.Placements[i].Nakshatra {
			t.Errorf("%s: %+v, with a chart %+v", p.Body, p, natal.Placements[i])
		}
	}

	path, err := a.SkyPath(morning.Add(-time.Hour), 60, 3)
	if err != nil || len(path) != 3 {
		t.Fatalf("%v, %v", path, err)
	}
	for i, p := range sky.Placements {
		if path[1][i] != p.Longitude {
			t.Errorf("%s: %v on the path, %v in the sky", p.Body, path[1][i], p.Longitude)
		}
	}
	for _, bad := range [][2]int{{0, 3}, {60, 0}, {60, maxPath + 1}} {
		if _, err := a.SkyPath(morning, bad[0], bad[1]); err == nil {
			t.Errorf("%v is accepted", bad)
		}
	}

	paces, err := a.SkyPaces(morning, 2)
	if err != nil || len(paces) != 2 {
		t.Fatalf("%v, %v", paces, err)
	}
	for i, p := range sky.Placements {
		if (paces[0][i] == model.PaceBack) != p.Retrograde {
			t.Errorf("%s: %s, retrograde %v", p.Body, paces[0][i], p.Retrograde)
		}
	}
	for _, bad := range []int{0, maxPath + 1} {
		if _, err := a.SkyPaces(morning, bad); err == nil {
			t.Errorf("%d days are accepted", bad)
		}
	}

	to := morning.AddDate(0, 1, 0)
	events, err := a.SkyEvents(morning, to)
	if err != nil {
		t.Fatal(err)
	}
	checkFilled(t, "SkyEvents", events)
	r, err := a.Scan(model.ScanRequest{Natal: somchai, From: morning, To: to, Bodies: model.Planets})
	if err != nil || len(events) == 0 || len(events) != len(r.Events) {
		t.Fatalf("%d events, %d with a chart, %v", len(events), len(r.Events), err)
	}
	for i, e := range events {
		if x := r.Events[i]; e.Kind != x.Kind || e.Body != x.Body || !e.Time.Equal(x.Time) || e.ToSign != x.ToSign {
			t.Errorf("%+v, with a chart %+v", e, x)
		}
	}
	d.events = nil
	if _, err := a.SkyEvents(morning, morning.AddDate(3, 0, 0)); err == nil {
		t.Error("three years are accepted")
	}
	if len(d.events) != 0 {
		t.Error("SkyEvents tells its progress")
	}
	// Scan can go without a chart too.
	r, err = a.Scan(model.ScanRequest{From: morning, To: to, Bodies: model.Planets})
	if err != nil || len(r.Events) != len(events) {
		t.Errorf("%d events, %v", len(r.Events), err)
	}
}

func TestScanTwiceAndCancel(t *testing.T) {
	a, d := testApp(t)
	started, goOn := make(chan struct{}), make(chan struct{})
	var once sync.Once
	d.onEmit = func(float64) {
		once.Do(func() {
			close(started)
			<-goOn
		})
	}
	long := model.ScanRequest{Natal: somchai, From: morning, To: morning.AddDate(100, 0, 0), Bodies: model.Planets}
	short := model.ScanRequest{Natal: somchai, From: morning, To: morning.AddDate(0, 2, 0), Bodies: []model.Body{model.Sun}}
	first := make(chan error)
	go func() {
		_, err := a.Scan(long)
		first <- err
	}()
	<-started
	_, err := a.Scan(short)
	wantError(t, "second scan", err, "กำลังค้นหาอยู่")

	a.CancelScan()
	a.CancelScan()
	// A new scan right after the cancel waits for the old one to end.
	second := make(chan error)
	go func() {
		_, err := a.Scan(short)
		second <- err
	}()
	close(goOn)
	if err := <-first; err == nil || err.Error() != "ยกเลิกแล้ว" {
		t.Errorf("cancelled scan: %v", err)
	}
	if err := <-second; err != nil {
		t.Errorf("scan after a cancel: %v", err)
	}
	if text := logText(t, a); text != "" {
		t.Errorf("a cancel is not a fault: %s", text)
	}
}

func TestPanics(t *testing.T) {
	a, d := testApp(t)
	d.onEmit = func(float64) { panic(errors.New("สมชาย")) }
	req := model.ScanRequest{Natal: somchai, From: morning, To: morning.AddDate(0, 2, 0), Bodies: []model.Body{model.Sun}}
	_, err := a.Scan(req)
	wantError(t, "panic in a scan", err, msgGeneral)
	d.onEmit = nil
	if _, err := a.Scan(req); err != nil {
		t.Errorf("the scanner is stuck: %v", err)
	}

	d.save = func(string, string, fileFilter) (string, error) {
		var none []int
		_ = none[len(req.Bodies)]
		return "", nil
	}
	_, err = a.Export(ExportRequest{Report: "natal", Format: "md", A: somchai})
	wantError(t, "panic in an export", err, msgGeneral)
	d.save = func(string, string, fileFilter) (string, error) { return "", nil }
	if r, err := a.Export(ExportRequest{Report: "natal", Format: "md", A: somchai}); err != nil || !r.Cancelled {
		t.Errorf("export is stuck: %+v, %v", r, err)
	}
	text := logText(t, a)
	for _, want := range []string{"Scan: panic", "Export: panic", "index out of range", "service_test.go:"} {
		if !strings.Contains(text, want) {
			t.Errorf("the log has no %q:\n%s", want, text)
		}
	}
}

// The log must not hold anything about a person, whatever fails.
func TestLogIsPrivate(t *testing.T) {
	a, d := testApp(t)
	d.save = func(_, name string, _ fileFilter) (string, error) {
		return filepath.Join(t.TempDir(), "gone", name), nil
	}
	a.Export(ExportRequest{Report: "natal", Format: "md", A: somchai})
	for _, err := range []error{
		fmt.Errorf("bad %s on 10 March 1988", somchai.Name),
		fmt.Errorf("a: %w", &os.PathError{Op: "open", Path: somchai.Name, Err: os.ErrPermission}),
		&export.Error{Kind: export.PrintFailed, Path: somchai.Name, Err: errors.Join(errors.New(somchai.Name), engine.ErrDate)},
		about(somchai.Place, scan.ErrNatal),
	} {
		do(a, "test", func() error { return err })
		do(a, "test", func() error { panic(err) })
		do(a, "test", func() error { panic(somchai) })
	}
	text := logText(t, a)
	for _, secret := range []string{"สมชาย", "กล้า", "เลิงนกทา", "1988", "104.5", "March"} {
		if strings.Contains(text, secret) {
			t.Errorf("the log holds %q:\n%s", secret, text)
		}
	}
	for _, want := range []string{"export noFolder", "open > permission denied", "export printFailed", engine.ErrDate.Error()} {
		if !strings.Contains(text, want) {
			t.Errorf("the log has no %q:\n%s", want, text)
		}
	}
}

func TestLogStaysSmall(t *testing.T) {
	l := newLog(t.TempDir())
	l.limit = 1000
	for range 200 {
		l.line(strings.Repeat("x", 50))
	}
	for _, path := range []string{l.path, l.path + ".old"} {
		if info, err := os.Stat(path); err != nil || info.Size() > 1200 {
			t.Errorf("%s: %v, %v", path, info, err)
		}
	}
}

// Calls of every kind at once, mostly for go test -race and for deadlocks.
func TestManyCallsAtOnce(t *testing.T) {
	a, d := testApp(t)
	dir := t.TempDir()
	d.save = func(_, name string, _ fileFilter) (string, error) { return filepath.Join(dir, name), nil }
	var wg sync.WaitGroup
	for i := range 40 {
		wg.Go(func() {
			b := with(somchai, func(b *model.BirthData) { b.Minute, b.Name = i, fmt.Sprint("คน ", i) })
			if _, err := a.Read(b); err != nil {
				t.Error(err)
			}
			if _, err := a.SavePerson(b); err != nil {
				t.Error(err)
			}
			if _, err := a.People("คน"); err != nil {
				t.Error(err)
			}
			if _, err := a.Places("น่าน"); err != nil {
				t.Error(err)
			}
			a.Scan(model.ScanRequest{Natal: b, From: morning, To: morning.AddDate(1, 0, 0), Bodies: []model.Body{model.Sun}})
			a.CancelScan()
			a.Export(ExportRequest{Report: "natal", Format: "json", A: b})
		})
	}
	wg.Wait()
	if list, err := a.People(""); err != nil || len(list) != 40 {
		t.Errorf("%d people, %v", len(list), err)
	}
}

func TestShutdown(t *testing.T) {
	a, d := testApp(t)
	started := make(chan struct{})
	var once sync.Once
	d.onEmit = func(float64) { once.Do(func() { close(started) }) }
	done := make(chan error)
	go func() {
		_, err := a.Scan(model.ScanRequest{Natal: somchai, From: morning, To: morning.AddDate(100, 0, 0), Bodies: model.Planets})
		done <- err
	}()
	<-started
	a.shutdown()
	a.shutdown()
	wantError(t, "scan", <-done, "ยกเลิกแล้ว")
	_, err := a.People("")
	wantError(t, "store", err, "ยกเลิกแล้ว")
}

func wantError(t *testing.T, name string, err error, want string) {
	t.Helper()
	if err == nil {
		t.Errorf("%s: no error", name)
		return
	}
	if text := err.Error(); !strings.Contains(text, want) || !thai(text) || len([]rune(text)) > 160 {
		t.Errorf("%s: %q, want %q", name, text, want)
	}
}

// thai reports whether a text can be shown to the user: Thai, on one line.
func thai(s string) bool {
	return !strings.Contains(s, "\n") && strings.ContainsFunc(s, func(r rune) bool { return unicode.Is(unicode.Thai, r) })
}

// checkFilled fails when a result has null in its JSON, on which a loop in the
// UI would stop. The lowest dasha and life period have an empty list or null by
// their contract.
func checkFilled(t *testing.T, name string, v any) {
	t.Helper()
	data, err := json.Marshal(v)
	if err != nil {
		t.Fatal(err)
	}
	var tree any
	if err := json.Unmarshal(data, &tree); err != nil {
		t.Fatal(err)
	}
	found := map[string]int{}
	var walk func(path string, v any)
	walk = func(path string, v any) {
		switch v := v.(type) {
		case nil:
			found[path]++
		case []any:
			for _, x := range v {
				walk(path+"[]", x)
			}
		case map[string]any:
			for k, x := range v {
				walk(path+"."+k, x)
			}
		}
	}
	walk(name, tree)
	if len(found) > 0 {
		t.Errorf("null in %v", found)
	}
}

// Every bound method is in the contract and the other way round.
func TestBoundMethods(t *testing.T) {
	data, err := os.ReadFile(filepath.Join("..", "docs", "ui-contract.md"))
	if err != nil {
		t.Skip("the contract is not here")
	}
	_, table, _ := strings.Cut(string(data), "## Methods")
	typ := reflect.TypeFor[*App]()
	for i := range typ.NumMethod() {
		if name := typ.Method(i).Name; !strings.Contains(table, "`"+name+"(") {
			t.Errorf("%s is not in the contract", name)
		}
	}
	for _, part := range strings.Split(table, "`") {
		name, rest, ok := strings.Cut(part, "(")
		if ok && rest != "" && name != "" && unicode.IsUpper(rune(name[0])) && !strings.Contains(name, " ") {
			if _, ok := typ.MethodByName(name); !ok {
				t.Errorf("%s is not bound", name)
			}
		}
	}
}
