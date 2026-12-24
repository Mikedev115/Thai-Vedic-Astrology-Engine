package taksa

import (
	"errors"
	"slices"
	"strings"
	"testing"
	"time"

	"aetoxastro/internal/model"
)

// Fixed offset, so the tests do not need a timezone database.
var bangkok = time.FixedZone("ICT", 7*3600)

func at(y int, m time.Month, d, hh, mm int) time.Time {
	return time.Date(y, m, d, hh, mm, 0, 0, bangkok)
}

func TestBirthDayTables(t *testing.T) {
	names := []string{"บริวาร", "อายุ", "เดช", "ศรี", "มูละ", "อุตสาหะ", "มนตรี", "กาลกิณี"}
	const (
		sun  = "อ อะ อา อิ อี อึ อื อุ อู เอ แอ โอ ใอ ไอ อำ ฤ ฤๅ ฦ ฦๅ"
		moon = "ก ข ฃ ค ฅ ฆ ง"
		mars = "จ ฉ ช ซ ฌ ญ"
		merc = "ฎ ฏ ฐ ฑ ฒ ณ"
		sat  = "ด ต ถ ท ธ น"
		jup  = "บ ป ผ ฝ พ ฟ ภ ม"
		rahu = "ย ร ล ว"
		ven  = "ศ ษ ส ห ฬ ฮ"
	)
	S, M, A, W, T, J, R, V := model.Sun, model.Moon, model.Mars, model.Mercury, model.Saturn, model.Jupiter, model.Rahu, model.Venus
	tests := []struct {
		day     string
		birth   time.Time // 5 January 2025 is a Sunday
		bodies  []model.Body
		letters []string
	}{
		{"วันอาทิตย์", at(2025, 1, 5, 12, 0), []model.Body{S, M, A, W, T, J, R, V}, []string{sun, moon, mars, merc, sat, jup, rahu, ven}},
		{"วันจันทร์", at(2025, 1, 6, 12, 0), []model.Body{M, A, W, T, J, R, V, S}, []string{moon, mars, merc, sat, jup, rahu, ven, sun}},
		{"วันอังคาร", at(2025, 1, 7, 12, 0), []model.Body{A, W, T, J, R, V, S, M}, []string{mars, merc, sat, jup, rahu, ven, sun, moon}},
		{"วันพุธกลางวัน", at(2025, 1, 8, 12, 0), []model.Body{W, T, J, R, V, S, M, A}, []string{merc, sat, jup, rahu, ven, sun, moon, mars}},
		{"วันพุธกลางคืน", at(2025, 1, 8, 21, 0), []model.Body{R, V, S, M, A, W, T, J}, []string{rahu, ven, sun, moon, mars, merc, sat, jup}},
		{"วันพฤหัสบดี", at(2025, 1, 9, 12, 0), []model.Body{J, R, V, S, M, A, W, T}, []string{jup, rahu, ven, sun, moon, mars, merc, sat}},
		{"วันศุกร์", at(2025, 1, 10, 12, 0), []model.Body{V, S, M, A, W, T, J, R}, []string{ven, sun, moon, mars, merc, sat, jup, rahu}},
		{"วันเสาร์", at(2025, 1, 11, 12, 0), []model.Body{T, J, R, V, S, M, A, W}, []string{sat, jup, rahu, ven, sun, moon, mars, merc}},
	}
	for _, tt := range tests {
		t.Run(tt.day, func(t *testing.T) {
			got, err := Read(tt.birth, DayStart(tt.birth))
			if err != nil {
				t.Fatal(err)
			}
			if got.BirthBody != tt.bodies[0] || got.BirthDayName != tt.day || got.BeforeSunrise {
				t.Errorf("got %s %s before=%v", got.BirthBody, got.BirthDayName, got.BeforeSunrise)
			}
			if len(got.Places) != 8 {
				t.Fatalf("got %d places", len(got.Places))
			}
			for i, p := range got.Places {
				if p.Name != names[i] || p.Body != tt.bodies[i] || strings.Join(p.Letters, " ") != tt.letters[i] {
					t.Errorf("place %d = %s %s %v, want %s %s %s", i+1, p.Name, p.Body, p.Letters, names[i], tt.bodies[i], tt.letters[i])
				}
				if p.Meaning == "" {
					t.Errorf("%s has no meaning", p.Name)
				}
			}
			kala, err := KalakiniLetters(got.BirthBody)
			if err != nil || strings.Join(kala, " ") != tt.letters[7] {
				t.Errorf("KalakiniLetters = %v, %v, want %s", kala, err, tt.letters[7])
			}
		})
	}
}

func TestDayEdges(t *testing.T) {
	tests := []struct {
		name       string
		birth      time.Time
		sunH, sunM int // sunrise
		body       model.Body
		before     bool
	}{
		{"Wednesday one minute before sunrise is still Tuesday", at(2025, 1, 8, 5, 59), 6, 0, model.Mars, true},
		{"Wednesday at sunrise", at(2025, 1, 8, 6, 0), 6, 0, model.Mercury, false},
		{"Wednesday 17:59 is day", at(2025, 1, 8, 17, 59), 6, 0, model.Mercury, false},
		{"Wednesday 18:00 is night", at(2025, 1, 8, 18, 0), 6, 0, model.Rahu, false},
		{"Wednesday 23:59 is night", at(2025, 1, 8, 23, 59), 6, 0, model.Rahu, false},
		{"Thursday midnight is Wednesday night", at(2025, 1, 9, 0, 0), 6, 0, model.Rahu, true},
		{"Thursday before sunrise is Wednesday night", at(2025, 1, 9, 5, 59), 6, 0, model.Rahu, true},
		{"Thursday at sunrise", at(2025, 1, 9, 6, 0), 6, 0, model.Jupiter, false},
		{"Thursday 18:00 stays Thursday", at(2025, 1, 9, 18, 0), 6, 0, model.Jupiter, false},
		{"Sunday before sunrise is Saturday", at(2025, 1, 5, 3, 0), 6, 0, model.Saturn, true},
		{"New Year before sunrise crosses the year", at(2025, 1, 1, 3, 0), 6, 0, model.Mars, true},
		{"a later sunrise is respected, before", at(2025, 1, 10, 6, 40), 6, 41, model.Jupiter, true},
		{"a later sunrise is respected, after", at(2025, 1, 10, 6, 41), 6, 41, model.Venus, false},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			y, m, d := tt.birth.Date()
			got, err := Read(tt.birth, at(y, m, d, tt.sunH, tt.sunM))
			if err != nil {
				t.Fatal(err)
			}
			if got.BirthBody != tt.body || got.BeforeSunrise != tt.before {
				t.Errorf("got %s before=%v, want %s before=%v", got.BirthBody, got.BeforeSunrise, tt.body, tt.before)
			}
		})
	}

	// A zero sunrise means the default 06:00.
	if got, err := Read(at(2025, 1, 9, 5, 59), time.Time{}); err != nil || got.BirthBody != model.Rahu {
		t.Errorf("zero sunrise: got %s, %v", got.BirthBody, err)
	}
	// Sunrise may come in another zone as long as it is the same local day.
	if got, err := Read(at(2025, 1, 9, 6, 0), at(2025, 1, 9, 6, 0).UTC()); err != nil || got.BirthBody != model.Jupiter {
		t.Errorf("UTC sunrise: got %s, %v", got.BirthBody, err)
	}
}

func TestReadErrors(t *testing.T) {
	if _, err := Read(time.Time{}, time.Time{}); err == nil {
		t.Error("empty birth accepted")
	}
	if _, err := Read(at(2025, 1, 9, 12, 0), at(2025, 1, 8, 6, 0)); err == nil {
		t.Error("sunrise of another day accepted")
	}
	if _, err := Places(model.Ketu); !errors.Is(err, ErrNotTaksaPlanet) {
		t.Errorf("Ketu: got %v", err)
	}
}

func TestReadTrueSun(t *testing.T) {
	const lat, lon = 13.7563, 100.5018
	// Bangkok, Wednesday 18 June 2025: sunrise about 05:50, sunset about 18:47.
	for _, tt := range []struct {
		birth time.Time
		body  model.Body
	}{
		{at(2025, 6, 18, 5, 40), model.Mars},
		{at(2025, 6, 18, 5, 58), model.Mercury},  // before 06:00 but after the real sunrise
		{at(2025, 6, 18, 18, 30), model.Mercury}, // after 18:00 but before the real sunset
		{at(2025, 6, 18, 18, 55), model.Rahu},
		{at(2025, 6, 19, 5, 40), model.Rahu},
	} {
		got, err := ReadTrueSun(tt.birth, lat, lon)
		if err != nil || got.BirthBody != tt.body {
			t.Errorf("%v: got %s, %v, want %s", tt.birth, got.BirthBody, err, tt.body)
		}
	}
	if _, err := ReadTrueSun(at(2025, 6, 18, 12, 0), 80, 100); !errors.Is(err, ErrNoSunEvent) {
		t.Errorf("polar summer: got %v", err)
	}
}

func TestReadingsDoNotShareLetters(t *testing.T) {
	a, _ := Places(model.Sun)
	a[0].Letters[0] = "changed"
	b, _ := Places(model.Sun)
	if b[0].Letters[0] != "อ" {
		t.Error("editing one reading changed the table")
	}
}

func TestEveryConsonantOnce(t *testing.T) {
	seen := map[string]int{}
	for _, list := range letters {
		for _, l := range list {
			seen[l]++
		}
	}
	consonants := 0
	for r := 'ก'; r <= 'ฮ'; r++ {
		if r != 'ฤ' && r != 'ฦ' { // these two are vowels that sit inside the block
			consonants++
		}
		if seen[string(r)] != 1 {
			t.Errorf("%c appears %d times", r, seen[string(r)])
		}
	}
	if consonants != 44 {
		t.Errorf("checked %d consonants, want 44", consonants)
	}
	for l, n := range seen {
		if n != 1 {
			t.Errorf("%s appears %d times", l, n)
		}
	}
	// Every vowel sign that can be typed has an owner.
	for _, r := range "ะาำิีึืุูเแโใไ" {
		if written[r].body != model.Sun {
			t.Errorf("vowel %U belongs to %q", r, written[r].body)
		}
	}
}

func TestCheckName(t *testing.T) {
	table := func(b model.Body) model.Taksa {
		p, err := Places(b)
		if err != nil {
			t.Fatal(err)
		}
		return model.Taksa{BirthBody: b, Places: p}
	}
	tests := []struct {
		name  string
		birth model.Body
		want  map[string]string // place: letters
		first string            // consonant and place
		kala  bool
	}{
		// Leading vowel: the first consonant is ก, not เ.
		{"เกษม", model.Sun, map[string]string{"บริวาร": "เอ", "อายุ": "ก", "กาลกิณี": "ษ", "อุตสาหะ": "ม"}, "ก อายุ", true},
		// Sara i, and ์ is not a letter.
		{"สมชาย", model.Moon, map[string]string{"มนตรี": "ส", "มูละ": "ม", "อายุ": "ช", "กาลกิณี": "อา", "อุตสาหะ": "ย"}, "ส มนตรี", true},
		// A tone mark and ั do not make a Monday name กาลกิณี.
		{"ขวัญ", model.Moon, map[string]string{"บริวาร": "ข", "อุตสาหะ": "ว", "อายุ": "ญ"}, "ข บริวาร", false},
		{"ก้อง", model.Moon, map[string]string{"บริวาร": "ก ง", "กาลกิณี": "อ"}, "ก บริวาร", true},
		{"วงศ์", model.Venus, map[string]string{"กาลกิณี": "ว", "เดช": "ง", "บริวาร": "ศ"}, "ว กาลกิณี", true},
		// ำ in one piece and in the split form, with a tone mark.
		{"น้ำ", model.Saturn, map[string]string{"บริวาร": "น", "มูละ": "อำ"}, "น บริวาร", false},
		{"น\u0E4D\u0E49า", model.Saturn, map[string]string{"บริวาร": "น", "มูละ": "อำ"}, "น บริวาร", false},
		{"น\u0E49\u0E4Dา", model.Saturn, map[string]string{"บริวาร": "น", "มูละ": "อำ"}, "น บริวาร", false},
		{"ฤทธิ์", model.Moon, map[string]string{"กาลกิณี": "ฤ อิ", "ศรี": "ท ธ"}, "ฤ กาลกิณี", true},
		{"ฤๅษี", model.Sun, map[string]string{"บริวาร": "ฤๅ อี", "กาลกิณี": "ษ"}, "ฤๅ บริวาร", true},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got := CheckName(tt.name, table(tt.birth))
			if len(got.Places) != 8 || len(got.Unknown) != 0 {
				t.Fatalf("places %d, unknown %q", len(got.Places), got.Unknown)
			}
			for _, p := range got.Places {
				if s := strings.Join(p.Letters, " "); s != tt.want[p.Name] {
					t.Errorf("%s = %q, want %q", p.Name, s, tt.want[p.Name])
				}
			}
			if f := got.FirstConsonant + " " + got.FirstPlace; f != tt.first {
				t.Errorf("first = %q, want %q", f, tt.first)
			}
			if got.HasKalakini != tt.kala {
				t.Errorf("HasKalakini = %v", got.HasKalakini)
			}
		})
	}

	got := CheckName("กก Ann-2", table(model.Moon))
	if got.Places[0].Count != 2 || len(got.Places[0].Letters) != 1 {
		t.Errorf("repeats: %+v", got.Places[0])
	}
	if !slices.Equal(got.Unknown, []string{"A", "n", "2"}) {
		t.Errorf("unknown = %q", got.Unknown)
	}
	if got := CheckName("กขค", model.Taksa{}); len(got.Places) != 0 || got.HasKalakini || got.FirstConsonant != "" {
		t.Errorf("empty table: %+v", got)
	}
}
