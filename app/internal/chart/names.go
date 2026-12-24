package chart

import "aetoxastro/internal/model"

// The one spelling of every Thai name used by the UI and the exports.

var signNames = [12]string{
	"เมษ", "พฤษภ", "เมถุน", "กรกฎ", "สิงห์", "กันย์",
	"ตุลย์", "พิจิก", "ธนู", "มังกร", "กุมภ์", "มีน",
}

var houseNames = [12]string{
	"ตนุ", "กดุมภะ", "สหัชชะ", "พันธุ", "ปุตตะ", "อริ",
	"ปัตนิ", "มรณะ", "ศุภะ", "กัมมะ", "ลาภะ", "วินาศ",
}

var nakshatraNames = [27]string{
	"อัศวินี", "ภรณี", "กฤติกา", "โรหิณี", "มฤคศิระ", "อารทรา",
	"ปุนัพพสุ", "ปุษยะ", "อาศเลษา", "มาฆะ", "บุรพผลคุนี", "อุตรผลคุนี",
	"หัสตะ", "จิตรา", "สวาตี", "วิสาขา", "อนุราธะ", "เชษฐา",
	"มูละ", "บุรพาษาฒ", "อุตราษาฒ", "ศรวณะ", "ธนิษฐา", "ศตภิษัช",
	"บุรพภัทรบท", "อุตรภัทรบท", "เรวดี",
}

var bodyNames = map[model.Body]string{
	model.Lagna: "ลัคนา", model.Sun: "อาทิตย์", model.Moon: "จันทร์",
	model.Mars: "อังคาร", model.Mercury: "พุธ", model.Jupiter: "พฤหัสบดี",
	model.Venus: "ศุกร์", model.Saturn: "เสาร์", model.Rahu: "ราหู",
	model.Ketu: "เกตุ", model.Uranus: "มฤตยู",
	model.Neptune: "เนปจูน", model.Pluto: "พลูโต", model.Tenth: "ทศมลัคนา",
}

// rerkNames repeat three times over the 27 nakshatras.
var rerkNames = [9]string{
	"ทลิทโท", "มหัทธโน", "โจโร", "ภูมิปาโล", "เทศาตรี", "เทวี", "เพชฌฆาต", "ราชา", "สมโณ",
}

// numerals are the signs the bodies are drawn with.
var numerals = map[model.Body]string{
	model.Lagna: "ลั", model.Sun: "๑", model.Moon: "๒", model.Mars: "๓",
	model.Mercury: "๔", model.Jupiter: "๕", model.Venus: "๖", model.Saturn: "๗",
	model.Rahu: "๘", model.Ketu: "๙", model.Uranus: "๐",
	model.Neptune: "น", model.Pluto: "พ", model.Tenth: "ท",
}

// SignName returns the Thai name of sign 1-12, or "" when out of range.
func SignName(sign int) string { return nameAt(signNames[:], sign) }

// HouseName returns the Thai name of house 1-12, or "" when out of range.
func HouseName(house int) string { return nameAt(houseNames[:], house) }

// NakshatraName returns the Thai name of nakshatra 1-27, or "" when out of range.
func NakshatraName(n int) string { return nameAt(nakshatraNames[:], n) }

// RerkName returns the ฤกษ์ of nakshatra 1-27, or "" when out of range. The
// first nine nakshatras give all the names.
func RerkName(nakshatra int) string {
	if nakshatra < 1 || nakshatra > len(nakshatraNames) {
		return ""
	}
	return rerkNames[(nakshatra-1)%len(rerkNames)]
}

// Numeral returns the sign a body is drawn with, ๑-๙, ๐, ลั, น, พ or ท, or "" when
// unknown.
func Numeral(b model.Body) string { return numerals[b] }

// BodyName returns the Thai name of a body, or "" when unknown.
func BodyName(b model.Body) string { return bodyNames[b] }

func nameAt(names []string, n int) string {
	if n < 1 || n > len(names) {
		return ""
	}
	return names[n-1]
}
