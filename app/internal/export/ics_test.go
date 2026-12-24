package export

import (
	"bytes"
	"slices"
	"strings"
	"testing"
	"time"
	"unicode"
	"unicode/utf8"

	"aetoxastro/internal/model"
)

type parsedCalendar struct {
	head   map[string]string
	events []map[string]string // at a moment
	days   []map[string]string // whole days
}

// parseICS is a small strict reader for RFC 5545: CRLF, 75 octets a line,
// unfolding, balanced components, allowed and required properties.
func parseICS(t *testing.T, data []byte) parsedCalendar {
	t.Helper()
	if !utf8.Valid(data) || !bytes.HasSuffix(data, []byte("\r\n")) {
		t.Fatal("not UTF-8, or the last line is not ended")
	}
	raw := strings.Split(strings.TrimSuffix(string(data), "\r\n"), "\r\n")
	var lines []string
	for i, l := range raw {
		if len(l) > 75 {
			t.Fatalf("line %d has %d octets", i+1, len(l))
		}
		if !utf8.ValidString(l) {
			t.Fatalf("line %d cuts a character: %q", i+1, l)
		}
		if strings.ContainsAny(l, "\r\n") || strings.IndexFunc(l, unicode.IsControl) >= 0 {
			t.Fatalf("line %d has a control character: %q", i+1, l)
		}
		if l == "" {
			t.Fatalf("line %d is empty", i+1)
		}
		if l[0] == ' ' {
			if i == 0 {
				t.Fatal("the file starts with a folded line")
			}
			lines[len(lines)-1] += l[1:]
			continue
		}
		lines = append(lines, l)
	}
	c := parsedCalendar{head: map[string]string{}}
	var stack []string
	seen := map[string]bool{}
	for _, l := range lines {
		name, value, ok := strings.Cut(l, ":")
		name, day := strings.CutSuffix(name, ";VALUE=DATE")
		if !ok || name == "" || strings.Trim(name, "ABCDEFGHIJKLMNOPQRSTUVWXYZ-") != "" {
			t.Fatalf("not a content line: %q", l)
		}
		switch name {
		case "BEGIN":
			stack = append(stack, value)
			if value == "VEVENT" {
				c.events = append(c.events, map[string]string{})
			}
			if strings.Join(stack, "/") != "VCALENDAR" && strings.Join(stack, "/") != "VCALENDAR/VEVENT" {
				t.Fatalf("unexpected component %v", stack)
			}
			continue
		case "END":
			if len(stack) == 0 || stack[len(stack)-1] != value {
				t.Fatalf("END:%s does not match %v", value, stack)
			}
			stack = stack[:len(stack)-1]
			continue
		}
		into := c.head
		switch len(stack) {
		case 0:
			t.Fatalf("content outside the calendar: %q", l)
		case 2:
			into = c.events[len(c.events)-1]
		}
		if _, twice := into[name]; twice {
			t.Fatalf("%s is given twice", name)
		}
		into[name] = unescapeICS(t, name, value)
		if day {
			into[name] += "T000000Z"
			into["day"] = "yes"
		}
	}
	if len(stack) != 0 {
		t.Fatalf("not closed: %v", stack)
	}
	if c.head["VERSION"] != "2.0" || c.head["PRODID"] == "" {
		t.Error("VERSION or PRODID is missing")
	}
	for _, e := range c.events {
		for _, p := range []string{"UID", "DTSTAMP", "DTSTART", "DTEND", "SUMMARY", "DESCRIPTION"} {
			if e[p] == "" {
				t.Fatalf("an event has no %s", p)
			}
		}
		if seen[e["UID"]] {
			t.Fatalf("UID %s is used twice", e["UID"])
		}
		seen[e["UID"]] = true
		start, err1 := time.Parse(icsTime, e["DTSTART"])
		end, err2 := time.Parse(icsTime, e["DTEND"])
		_, err3 := time.Parse(icsTime, e["DTSTAMP"])
		if err1 != nil || err2 != nil || err3 != nil || !end.After(start) {
			t.Fatalf("bad times in %v", e)
		}
	}
	whole := func(e map[string]string) bool { return e["day"] != "" }
	for _, e := range c.events {
		if whole(e) {
			c.days = append(c.days, e)
		}
	}
	c.events = slices.DeleteFunc(c.events, whole)
	return c
}

func unescapeICS(t *testing.T, name, s string) string {
	t.Helper()
	isText := name == "SUMMARY" || name == "DESCRIPTION" || strings.HasPrefix(name, "X-WR")
	var b strings.Builder
	for i := 0; i < len(s); i++ {
		switch {
		case s[i] == '\\' && i+1 < len(s) && strings.IndexByte(`\;,nN`, s[i+1]) >= 0:
			i++
			if s[i] == 'n' || s[i] == 'N' {
				b.WriteByte('\n')
			} else {
				b.WriteByte(s[i])
			}
		case s[i] == '\\' || isText && (s[i] == ';' || s[i] == ','):
			t.Fatalf("%s is not escaped: %q", name, s)
		default:
			b.WriteByte(s[i])
		}
	}
	return b.String()
}

func TestICS(t *testing.T) {
	r := Scan{yearScan(), Options{Generated: generated}}
	data, err := ICS(r)
	if err != nil {
		t.Fatal(err)
	}
	c := parseICS(t, data)
	if len(c.events) != len(r.Result.Events) {
		t.Fatalf("%d events, want %d", len(c.events), len(r.Result.Events))
	}
	for i, e := range r.Result.Events {
		got := c.events[i]
		if got["DTSTART"] != e.Time.UTC().Format("20060102T150405Z") || got["DTSTAMP"] != "20261224T023000Z" {
			t.Errorf("event %d has the wrong time: %v", i, got)
		}
		if got["SUMMARY"] != eventText(e, "ราศี") {
			t.Errorf("event %d is called %q", i, got["SUMMARY"])
		}
	}

	// The same scan made later gives the same UIDs; a shorter one keeps them.
	later := r
	later.Options.Generated = generated.Add(48 * time.Hour)
	later.Result.Events = later.Result.Events[10:20]
	data, err = ICS(later)
	if err != nil {
		t.Fatal(err)
	}
	for i, e := range parseICS(t, data).events {
		if e["UID"] != c.events[10+i]["UID"] {
			t.Errorf("the UID of event %d changed", i)
		}
	}

	// The same event twice still has two UIDs.
	later.Result.Events = []model.TransitEvent{r.Result.Events[0], r.Result.Events[0]}
	data, err = ICS(later)
	if err != nil {
		t.Fatal(err)
	}
	if n := len(parseICS(t, data).events); n != 2 {
		t.Errorf("%d events, want 2", n)
	}
}

// Each change of the Taksa inside the scan is a whole day, and each event tells the places of its planet.
func TestTaksaInICS(t *testing.T) {
	data, err := ICS(Scan{yearScan(), Options{Generated: generated}})
	if err != nil {
		t.Fatal(err)
	}
	c := parseICS(t, data)
	found := false
	for _, d := range c.days {
		if d["SUMMARY"] == "ทักษาจร อายุย่าง 36 เปลี่ยนเป็นพฤหัสบดี" {
			found = d["DTSTART"] == "20270725T000000Z" && d["DTEND"] == "20270726T000000Z" &&
				strings.Contains(d["DESCRIPTION"], "กาลกิณีจร: เสาร์") && strings.Contains(d["DESCRIPTION"], "ตกกลางตาราง")
		}
	}
	if !found {
		t.Errorf("no year from the birthday on: %v", c.days)
	}
	for i, e := range yearScan().Events {
		has := strings.Contains(c.events[i]["DESCRIPTION"], "ภูมิทักษา: เดิม")
		if want := e.Body != model.Ketu && e.Body != model.Uranus; has != want {
			t.Errorf("places of %s: %v, want %v", e.Body, has, want)
		}
	}
}

func TestICSKeepsNames(t *testing.T) {
	for kind, want := range map[string]string{
		"ics": `ก;ข,ค\ง:จ`, "quotes": hostileNames["quotes"], "emoji": hostileNames["emoji"],
	} {
		scan := yearScan()
		scan.Natal.Birth.Name = hostileNames[kind]
		data, err := ICS(Scan{Result: scan})
		if err != nil {
			t.Fatal(err)
		}
		c := parseICS(t, data)
		if got := c.head["X-WR-CALNAME"]; got != "ดาวจร "+want {
			t.Errorf("calendar name %q, want %q", got, want)
		}
		if !strings.HasPrefix(c.events[0]["DESCRIPTION"], "ดวงกำเนิด: "+want+"\nเวลา: ") {
			t.Errorf("description %q", c.events[0]["DESCRIPTION"])
		}
	}
}

// A folded line never separates a Thai letter from its marks.
func TestFolding(t *testing.T) {
	for pad := range 80 {
		s := strings.Repeat("x", pad) + strings.Repeat("ผู้น้ำที่กิ๊ก", 20)
		var c calendar
		c.line(s)
		out := strings.TrimSuffix(c.String(), "\r\n")
		if strings.ReplaceAll(out, "\r\n ", "") != s {
			t.Fatal("unfolding does not give the text back")
		}
		for i, l := range strings.Split(out, "\r\n") {
			if len(l) > 75 {
				t.Fatalf("%d octets", len(l))
			}
			if i > 0 {
				if r, _ := utf8.DecodeRuneInString(l[1:]); joins(r) {
					t.Fatalf("line starts with a mark: %q", l)
				}
			}
		}
	}
}
