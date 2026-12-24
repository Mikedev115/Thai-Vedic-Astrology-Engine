// Package places finds the coordinates of a birth place: offline in a list for
// Thailand, and online with OpenStreetMap when the user asks for it.
package places

import (
	"cmp"
	_ "embed"
	"fmt"
	"slices"
	"strconv"
	"strings"
	"sync"
	"unicode"
)

// Place is a place to choose from.
type Place struct {
	Name     string // เมืองเชียงใหม่
	Province string // เชียงใหม่; abroad the region and the country
	Lat, Lon float64
	Timezone string // IANA name, or "" when it is not certain
}

const thaiZone = "Asia/Bangkok"

//go:embed thailand.tsv
var thailand string

// entry is a place with the texts it is found by, already folded.
type entry struct {
	Place
	capital   bool
	names     []string
	provinces []string
}

var entries = sync.OnceValue(func() []entry {
	list, err := parse(thailand)
	if err != nil {
		panic(err) // the file is part of the program and tested
	}
	return list
})

func parse(data string) ([]entry, error) {
	var list []entry
	others := map[string][]string{} // folded names of each province
	for i, line := range strings.Split(data, "\n") {
		line = strings.TrimRight(line, "\r")
		if line == "" || strings.HasPrefix(line, "#") {
			continue
		}
		f := strings.Split(line, "\t")
		if len(f) != 6 && len(f) != 7 {
			return nil, fmt.Errorf("places: line %d has %d columns", i+1, len(f))
		}
		lat, err := strconv.ParseFloat(f[4], 64)
		if err != nil {
			return nil, fmt.Errorf("places: line %d: %w", i+1, err)
		}
		lon, err := strconv.ParseFloat(f[5], 64)
		if err != nil {
			return nil, fmt.Errorf("places: line %d: %w", i+1, err)
		}
		e := entry{Place: Place{Name: f[2], Province: f[0], Lat: lat, Lon: lon, Timezone: thaiZone}}
		e.names = []string{fold(f[2]), fold(f[3])}
		var more []string // other names, of the province on its first line
		if len(f) == 7 {
			for _, name := range strings.Split(f[6], ",") {
				more = append(more, fold(name))
			}
		}
		if _, ok := others[f[0]]; !ok {
			e.capital = true
			others[f[0]] = append([]string{fold(f[0]), fold(f[1])}, more...)
		} else {
			e.names = append(e.names, more...)
		}
		e.provinces = others[f[0]]
		list = append(list, e)
	}
	return list, nil
}

// All lists every place of Thailand, province by province in the order of the
// file, the capital district of each first.
func All() []Place {
	out := make([]Place, 0, len(entries()))
	for _, e := range entries() {
		out = append(out, e.Place)
	}
	return out
}

// Search finds places of Thailand by district or province, in Thai or English,
// best match first. An empty query finds nothing.
func Search(query string, limit int) []Place {
	hits := search(query)
	out := make([]Place, 0, min(limit, len(hits)))
	for _, h := range hits[:min(limit, len(hits))] {
		out = append(out, h.Place)
	}
	return out
}

// Match finds the places a query can mean when nobody is there to choose: those
// whose name, or whose province for its capital district, is exactly the query,
// or else everything Search finds. Only a single answer is a certain one.
func Match(query string) []Place {
	hits := search(query)
	const exact = 1 // the worst rank of an exact name, see entry.rank
	var out []Place
	for _, h := range hits {
		if h.rank <= exact || hits[0].rank > exact {
			out = append(out, h.Place)
		}
	}
	return out
}

type hit struct {
	Place
	rank int
}

// search returns every place that fits, best match first.
func search(query string) []hit {
	words := split(query)
	if len(words) == 0 {
		return nil
	}
	var hits []hit
	for _, e := range entries() {
		if r := e.rank(words); r >= 0 {
			hits = append(hits, hit{e.Place, r})
		}
	}
	slices.SortStableFunc(hits, func(a, b hit) int { return cmp.Compare(a.rank, b.rank) })
	return hits
}

// rank is how well a place fits, 0 being best and -1 not at all.
func (e entry) rank(words []string) int {
	whole := strings.Join(words, "")
	some := func(list []string, test func(s, part string) bool, part string) bool {
		return slices.ContainsFunc(list, func(s string) bool { return test(s, part) })
	}
	equal := func(s, part string) bool { return s == part }
	inProvince := func(test func(s, part string) bool, capital, other int) int {
		switch {
		case !some(e.provinces, test, whole):
			return 99
		case e.capital:
			return capital
		}
		return other
	}
	best := min(inProvince(equal, 1, 4), inProvince(strings.HasPrefix, 2, 6), inProvince(strings.Contains, 8, 9))
	switch {
	case some(e.names, equal, whole):
		best = 0
	case some(e.names, strings.HasPrefix, whole):
		best = min(best, 2)
	case some(e.names, strings.Contains, whole):
		best = min(best, 7)
	}
	if best < 99 {
		return best
	}
	// Several words, such as "ปัว น่าน": each must fit somewhere, one of them the
	// name of the place.
	named, exact := false, false
	for _, w := range words {
		in := some(e.names, strings.Contains, w)
		if !in && !some(e.provinces, strings.Contains, w) {
			return -1
		}
		named = named || in
		exact = exact || some(e.names, equal, w)
	}
	switch {
	case !named || len(words) == 1:
		return -1
	case exact:
		return 0
	}
	return 5
}

// words that only say what kind of place a name is
var (
	kindWords    = []string{"จังหวัด", "อำเภอ"}
	kindPrefixes = []string{"จ.", "อ.", "เขต"}
	kindEnglish  = []string{"province", "changwat", "district", "amphoe", "amphur", "khet"}
)

// split cuts a query into folded words without the kinds of place.
func split(query string) []string {
	query = strings.ToLower(plain(query))
	for _, w := range kindWords {
		query = strings.ReplaceAll(query, w, " ")
	}
	var words []string
	for _, w := range strings.FieldsFunc(query, func(r rune) bool { return unicode.IsSpace(r) || r == ',' || r == '/' }) {
		// "อ.ปัวจ.น่าน" is written without a space too.
		w = strings.ReplaceAll(strings.ReplaceAll(w, "จ.", " จ."), "อ.", " อ.")
		for _, part := range strings.Fields(w) {
			for _, p := range kindPrefixes {
				part = strings.TrimPrefix(part, p)
			}
			if part = fold(part); part != "" && !slices.Contains(kindEnglish, part) {
				words = append(words, part)
			}
		}
	}
	return words
}

// plain writes the letters of a text in one way: ำ is also typed as two signs,
// and text from the web can hold invisible marks.
func plain(s string) string {
	return strings.NewReplacer("ํา", "ำ", "เเ", "แ", "\u200b", "", "\ufeff", "").Replace(s)
}

// fold leaves only what is compared: letters, marks and digits in lower case.
func fold(s string) string {
	return strings.Map(func(r rune) rune {
		if unicode.IsLetter(r) || unicode.IsMark(r) || unicode.IsDigit(r) {
			return unicode.ToLower(r)
		}
		return -1
	}, plain(s))
}
