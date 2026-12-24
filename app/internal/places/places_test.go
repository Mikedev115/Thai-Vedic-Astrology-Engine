package places

import (
	"math"
	"slices"
	"testing"
	"time"
)

func TestList(t *testing.T) {
	capitals := map[string]entry{}
	seen := map[string]bool{}
	for _, e := range entries() {
		key := e.Province + "/" + e.Name
		if seen[key] {
			t.Errorf("%s is listed twice", key)
		}
		seen[key] = true
		if e.Lat < 5.6 || e.Lat > 20.5 || e.Lon < 97.3 || e.Lon > 105.7 {
			t.Errorf("%s at %v, %v is not in Thailand", key, e.Lat, e.Lon)
		}
		if e.capital {
			capitals[e.Province] = e
		}
		// No district is further than this from its capital.
		if c := capitals[e.Province]; math.Hypot(e.Lat-c.Lat, e.Lon-c.Lon) > 1.6 {
			t.Errorf("%s is too far from %s", key, c.Name)
		}
		for _, s := range append(slices.Clone(e.names), e.provinces...) {
			if s == "" {
				t.Errorf("%s has an empty name", key)
			}
		}
	}
	if len(seen) != 928 {
		t.Errorf("%d districts", len(seen))
	}
	if len(capitals) != 77 {
		t.Errorf("%d provinces", len(capitals))
	}
	// Two capitals on one spot would be a copying mistake.
	for a, x := range capitals {
		for b, y := range capitals {
			if a < b && math.Hypot(x.Lat-y.Lat, x.Lon-y.Lon) < 0.08 {
				t.Errorf("%s and %s are at the same place", a, b)
			}
		}
	}
}

func TestSearch(t *testing.T) {
	for query, want := range map[string]string{
		"เชียงใหม่": "เมืองเชียงใหม่", "เมืองเชียงใหม่": "เมืองเชียงใหม่", "จังหวัดเชียงใหม่": "เมืองเชียงใหม่",
		"จ.เชียงใหม่": "เมืองเชียงใหม่", "จ. เชียงใหม่": "เมืองเชียงใหม่", " เชียง ใหม่ ": "เมืองเชียงใหม่",
		"อ.เมือง จ.เชียงใหม่": "เมืองเชียงใหม่", "อำเภอเมือง จังหวัดเชียงใหม่": "เมืองเชียงใหม่",
		"chiang mai": "เมืองเชียงใหม่", "CHIANGMAI": "เมืองเชียงใหม่", "Mueang Chiang Mai District": "เมืองเชียงใหม่",
		"เชียงใ": "เมืองเชียงใหม่", "chiang m": "เมืองเชียงใหม่",
		"กทม": "พระนคร", "กทม.": "พระนคร", "กรุงเทพฯ": "พระนคร", "bangkok": "พระนคร", "เขตบางรัก": "บางรัก", "เขต บางรัก": "บางรัก",
		"อยุธยา": "พระนครศรีอยุธยา", "โคราช": "เมืองนครราชสีมา", "korat": "เมืองนครราชสีมา",
		"ปัว": "ปัว", "อ.ปัว": "ปัว", "อ.ปัวจ.น่าน": "ปัว", "ปัว น่าน": "ปัว", "pua, nan": "ปัว", "น่าน ปัว": "ปัว",
		"น่าน": "เมืองน่าน", "Nan": "เมืองน่าน", "ลําปาง": "เมืองลำปาง", "เเพร่": "เมืองแพร่",
		"si sa ket": "เมืองศรีสะเกษ", "sisaket": "เมืองศรีสะเกษ", "Buriram": "เมืองบุรีรัมย์", "สิรินธร": "สิรินธร",
		"หาดใหญ่": "หาดใหญ่", "เชียงดาว": "เชียงดาว", "hua hin": "หัวหิน", "อ.ปาย": "ปาย", "เกาะสมุย": "เกาะสมุย",
		"แม่สอด ตาก": "แม่สอด", "เฉลิมพระเกียรติ น่าน": "เฉลิมพระเกียรติ", "ป่าพยอม": "ป่าพะยอม", "Pattaya": "บางละมุง", "พัทยา": "บางละมุง",
	} {
		got := Search(query, 20)
		if len(got) == 0 || got[0].Name != want {
			t.Errorf("%q finds %v, want %s first", query, got, want)
		}
	}
	for _, query := range []string{"", "  ", "จ.", "อำเภอ", "district", "ลอนดอน", "ปัว เชียงใหม่", "%", "\x00"} {
		if got := Search(query, 20); len(got) != 0 {
			t.Errorf("%q finds %v", query, got)
		}
	}
	if got := Search("เมือง", 20); len(got) != 20 {
		t.Errorf("%d results, want the limit", len(got))
	}
	all := Search("อุบลราชธานี", 50)
	if len(all) != 25 || all[0].Province != "อุบลราชธานี" || all[0].Timezone != "Asia/Bangkok" {
		t.Errorf("Ubon Ratchathani: %d results, %+v", len(all), all[:1])
	}
}

// Every province is found first by its own Thai and English name.
func TestEveryProvince(t *testing.T) {
	for _, e := range entries() {
		if !e.capital {
			continue
		}
		for _, name := range e.provinces {
			if got := Search(name, 1); len(got) != 1 || got[0].Province != e.Province || got[0].Name != e.Name {
				t.Errorf("%s finds %+v", name, got)
			}
		}
	}
}

// Every district is found first by its name with its province, in both languages.
func TestEveryDistrict(t *testing.T) {
	for _, e := range entries() {
		for _, query := range []string{"อ." + e.Name + " จ." + e.Province, e.Name + " " + e.Province} {
			if got := Search(query, 1); len(got) != 1 || got[0] != e.Place {
				t.Errorf("%s finds %+v", query, got)
			}
		}
	}
}

func TestParseErrors(t *testing.T) {
	for _, line := range []string{"a\tb", "a\tb\tc\td\tx\t100", "a\tb\tc\td\t13\tx"} {
		if _, err := parse(line); err == nil {
			t.Errorf("%q is accepted", line)
		}
	}
	list, err := parse("# note\r\nก\ta\tข\tb\t13.5\t100.5\r\n\r\n")
	if err != nil || len(list) != 1 || list[0].Lon != 100.5 {
		t.Errorf("Windows line ends: %v, %v", list, err)
	}
}

func TestCountryZones(t *testing.T) {
	zones := countryZones()
	if len(zones) < 200 || zones["th"] != thaiZone || zones["jp"] != "Asia/Tokyo" || zones["us"] != "" || zones["vn"] != "" {
		t.Errorf("%d zones, th %q, jp %q, us %q", len(zones), zones["th"], zones["jp"], zones["us"])
	}
	for country, zone := range zones {
		if _, err := time.LoadLocation(zone); err != nil || len(country) != 2 {
			t.Errorf("%q: %v", country, err)
		}
	}
}

// TestMatch: a place is only taken without asking when it is the only one meant.
func TestMatch(t *testing.T) {
	for query, want := range map[string]int{"ปัว": 1, "เชียงใหม่": 1, "ปัว น่าน": 1, "เฉลิมพระเกียรติ น่าน": 1, "เฉลิมพระเกียรติ": 5, "ไม่มีที่นี่": 0, "": 0} {
		if got := Match(query); len(got) != want {
			t.Errorf("%q: %d places, want %d: %v", query, len(got), want, got)
		}
	}
	if got := Match("เมือง"); len(got) < 50 {
		t.Errorf("เมือง: only %d places", len(got))
	}
}
