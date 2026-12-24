package export

import (
	"fmt"
	"math"
	"strings"
	"time"
	"unicode"
	"unicode/utf8"

	"aetoxastro/internal/chart"
	"aetoxastro/internal/model"
)

var aspectNames = map[int]string{0: "กุม", 60: "โยค", 90: "จตุโกณ", 120: "ตรีโกณ", 180: "เล็ง"}

func aspectName(angle int) string {
	if n, ok := aspectNames[angle]; ok {
		return n
	}
	return fmt.Sprintf("%d°", angle)
}

var (
	monthNames = [12]string{
		"มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน",
		"กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม",
	}
	monthShort = [12]string{
		"ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.",
		"ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค.",
	}
	dayNames = [7]string{"อาทิตย์", "จันทร์", "อังคาร", "พุธ", "พฤหัสบดี", "ศุกร์", "เสาร์"}
)

// buddhistYear is the CE year + 543 in every period, also before 1941.
func buddhistYear(t time.Time) int { return t.Year() + 543 }

func longDate(t time.Time) string {
	return fmt.Sprintf("วัน%sที่ %d %s พ.ศ. %d", dayNames[t.Weekday()], t.Day(), monthNames[t.Month()-1], buddhistYear(t))
}

func shortDate(t time.Time) string {
	return fmt.Sprintf("%d %s %d", t.Day(), monthShort[t.Month()-1], buddhistYear(t))
}

func clock(t time.Time) string { return t.Format("15:04") + " น." }

func zoneName(t time.Time) string {
	return fmt.Sprintf("%s (UTC%s)", clean(t.Location().String()), t.Format("-07:00"))
}

// localMoment is the moment of a chart in its own timezone.
func localMoment(c model.Chart) (time.Time, error) {
	if c.Birth.Timezone == "" { // LoadLocation would quietly take it as UTC
		return time.Time{}, badInput(fmt.Errorf("the chart has no timezone"))
	}
	loc, err := time.LoadLocation(c.Birth.Timezone)
	if err != nil {
		return time.Time{}, badInput(err)
	}
	return c.Moment.In(loc), nil
}

// degrees cuts to the whole minute, so a planet never shows as 30°00′.
func degrees(x float64) string {
	m := int(math.Floor(x*60 + 1e-6))
	if x < 30 {
		m = min(m, 30*60-1)
	}
	return fmt.Sprintf("%d°%02d′", m/60, m%60)
}

// clean makes text from the user fit on one line. Direction marks are dropped
// because they can make the text after them run backwards.
func clean(s string) string {
	s = strings.Map(func(r rune) rune {
		switch {
		case unicode.IsControl(r) || unicode.IsSpace(r):
			return ' '
		case r == utf8.RuneError, r == 0x200B, r == 0x200E, r == 0x200F, r == 0xFEFF,
			r >= 0x202A && r <= 0x202E, r >= 0x2060 && r <= 0x2069, r >= 0xFFF9 && r <= 0xFFFB:
			return -1
		}
		return r
	}, strings.ToValidUTF8(s, ""))
	return strings.Join(strings.Fields(s), " ")
}

func personName(b model.BirthData) string {
	if n := clean(b.Name); n != "" {
		return n
	}
	return "ไม่ระบุชื่อ"
}

// joins reports whether r belongs to the character before it: Thai vowels and
// tone marks, ำ, other combining marks, and the parts of an emoji.
func joins(r rune) bool {
	return unicode.Is(unicode.M, r) || r == 0x0E33 || r == 0x200D || r >= 0x1F3FB && r <= 0x1F3FF
}

// cutPoint is the largest index <= limit bytes where s can be cut without
// splitting a character from its marks, or at least without splitting a rune.
func cutPoint(s string, limit int) int {
	if len(s) <= limit {
		return len(s)
	}
	for !utf8.RuneStart(s[limit]) {
		limit--
	}
	for i := limit; i > 0; {
		if r, _ := utf8.DecodeRuneInString(s[i:]); !joins(r) {
			if p, _ := utf8.DecodeLastRuneInString(s[:i]); p != 0x200D {
				return i
			}
		}
		_, n := utf8.DecodeLastRuneInString(s[:i])
		i -= n
	}
	return limit
}

// shorten keeps about n characters for headings and table heads.
func shorten(s string, n int) string {
	count := 0
	for i, r := range s {
		if count == n {
			if !joins(r) {
				return strings.TrimSpace(s[:i]) + "…"
			}
			// a very long run of marks must not make the text long again
			if i > 12*n {
				return strings.TrimSpace(s[:i]) + "…"
			}
			continue
		}
		if !joins(r) {
			count++
		}
		if i > 12*n {
			return s[:i] + "…"
		}
	}
	return s
}

func houseList(houses []int) []string {
	out := make([]string, len(houses))
	for i, h := range houses {
		out[i] = chart.HouseName(h)
	}
	return out
}

// eventText says what happened. sign is the word written before each sign name.
func eventText(e model.TransitEvent, sign string) string {
	body, from, to := chart.BodyName(e.Body), sign+chart.SignName(e.FromSign), sign+chart.SignName(e.ToSign)
	switch e.Kind {
	case model.Ingress:
		return body + "ย้ายจาก" + from + "เข้า" + to
	case model.Retrograde:
		return body + "เริ่มพักรใน" + to
	case model.Direct:
		return body + "เลิกพักรใน" + to
	}
	return body + " " + clean(string(e.Kind))
}

// aspectText names an aspect from the side of A, such as "กุมจันทร์ 1°02′".
func aspectText(a model.Aspect) string {
	return fmt.Sprintf("%s%s %s", aspectName(a.Angle), chart.BodyName(a.B), degrees(a.Orb))
}
