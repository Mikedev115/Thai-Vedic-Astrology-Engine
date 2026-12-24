package taksa

import (
	"fmt"
	"slices"
	"strings"
	"unicode"

	"aetoxastro/internal/model"
)

// letters are the Thai letters of each planet (วรรค). Vowels are written on อ,
// as Thai tables print them, so "อี" stands for the sign ี.
// Sources: Royal Institute table quoted by Amnat Paksasuk (2013) p. 82,
// thaibabyname.com, sanook.com/horoscope/238457, sarakadee.com (ฃ ฅ).
// The sources differ on ฮ and ฤ: see docs/calculation-taksa.md.
var letters = map[model.Body][]string{
	model.Sun: {"อ", "อะ", "อา", "อิ", "อี", "อึ", "อื", "อุ", "อู",
		"เอ", "แอ", "โอ", "ใอ", "ไอ", "อำ", "ฤ", "ฤๅ", "ฦ", "ฦๅ"},
	model.Moon:    {"ก", "ข", "ฃ", "ค", "ฅ", "ฆ", "ง"},
	model.Mars:    {"จ", "ฉ", "ช", "ซ", "ฌ", "ญ"},
	model.Mercury: {"ฎ", "ฏ", "ฐ", "ฑ", "ฒ", "ณ"},
	model.Saturn:  {"ด", "ต", "ถ", "ท", "ธ", "น"},
	model.Jupiter: {"บ", "ป", "ผ", "ฝ", "พ", "ฟ", "ภ", "ม"},
	model.Rahu:    {"ย", "ร", "ล", "ว"},
	model.Venus:   {"ศ", "ษ", "ส", "ห", "ฬ", "ฮ"},
}

// letterOwner is one written character with its table form and planet.
type letterOwner struct {
	letter string
	body   model.Body
}

// written maps each character as typed to its entry in letters.
var written = func() map[rune]letterOwner {
	m := map[rune]letterOwner{}
	for body, list := range letters {
		for _, l := range list {
			sign := []rune(l)
			if len(sign) == 2 { // a vowel printed on อ; ฤๅ and ฦๅ are joined in CheckName
				sign = []rune(strings.Replace(l, "อ", "", 1))
			}
			if len(sign) == 1 {
				m[sign[0]] = letterOwner{l, body}
			}
		}
	}
	return m
}()

// uncounted are signs that belong to no planet: tone marks, ์ and ั (both
// expressly allowed by the sources, even for a Monday birth), and ็ ฯ ๆ and
// rare marks, which no source lists.
const uncounted = "\u0E48\u0E49\u0E4A\u0E4B\u0E4C\u0E31\u0E47\u0E2F\u0E46\u0E3A\u0E4D\u0E4E"

// KalakiniLetters returns the กาลกิณี letters for a birth planet.
func KalakiniLetters(birth model.Body) ([]string, error) {
	start := ringIndex(birth)
	if start < 0 {
		return nil, fmt.Errorf("%w: %q", ErrNotTaksaPlanet, birth)
	}
	last := ring[(start+len(ring)-1)%len(ring)].body
	return slices.Clone(letters[last]), nil
}

// NamePlace is what one Taksa place holds of a name.
type NamePlace struct {
	Name    string     `json:"name"` // บริวาร ... กาลกิณี
	Body    model.Body `json:"body"`
	Letters []string   `json:"letters"` // each letter once, in order of appearance
	Count   int        `json:"count"`   // with repeats
}

// NameCheck is a name read against a Taksa table.
type NameCheck struct {
	Name           string      `json:"name"`
	Places         []NamePlace `json:"places"` // same order as the table
	HasKalakini    bool        `json:"hasKalakini"`
	FirstConsonant string      `json:"firstConsonant"` // skips a leading vowel, so เกษม gives ก
	FirstPlace     string      `json:"firstPlace"`     // place of that consonant
	Unknown        []string    `json:"unknown"`        // characters that are not Thai letters
}

// CheckName sorts the written letters of a name into the places of t.
// Every written consonant and vowel sign counts once per use, silent ones
// included. A vowel that is not written, as in คน, does not count.
func CheckName(name string, t model.Taksa) NameCheck {
	out := NameCheck{Name: name, Places: make([]NamePlace, len(t.Places)), Unknown: []string{}}
	byBody := map[model.Body]int{}
	for i, p := range t.Places {
		out.Places[i] = NamePlace{Name: p.Name, Body: p.Body, Letters: []string{}}
		byBody[p.Body] = i
	}

	runes := []rune(joinSaraAm(name))
	for i := 0; i < len(runes); i++ {
		r := runes[i]
		own, ok := written[r]
		if !ok {
			skip := strings.ContainsRune(uncounted, r) || unicode.IsSpace(r) ||
				unicode.IsPunct(r) || unicode.Is(unicode.Cf, r)
			if !skip && !slices.Contains(out.Unknown, string(r)) {
				out.Unknown = append(out.Unknown, string(r))
			}
			continue
		}
		// ฤ and ฦ take the long sign ๅ (or า, a common way to type it).
		if (r == 'ฤ' || r == 'ฦ') && i+1 < len(runes) && (runes[i+1] == 'ๅ' || runes[i+1] == 'า') {
			own.letter = string(r) + "ๅ"
			i++
		}
		at, ok := byBody[own.body]
		if !ok {
			continue // t has no places
		}
		p := &out.Places[at]
		p.Count++
		if !slices.Contains(p.Letters, own.letter) {
			p.Letters = append(p.Letters, own.letter)
		}
		if out.FirstConsonant == "" && r >= 'ก' && r <= 'ฮ' {
			out.FirstConsonant, out.FirstPlace = own.letter, p.Name
		}
		if p.Name == places[len(places)-1].name {
			out.HasKalakini = true
		}
	}
	return out
}

// joinSaraAm turns the split form of ำ (นิคหิต, an optional tone mark, then า)
// into the single character, so that it is not read as า.
func joinSaraAm(s string) string {
	s = strings.ReplaceAll(s, "\u0E4D\u0E32", "\u0E33")
	for _, tone := range []string{"\u0E48", "\u0E49", "\u0E4A", "\u0E4B"} {
		s = strings.ReplaceAll(s, "\u0E4D"+tone+"\u0E32", tone+"\u0E33")
		s = strings.ReplaceAll(s, tone+"\u0E4D\u0E32", tone+"\u0E33")
	}
	return s
}
