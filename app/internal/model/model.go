// Package model holds the types shared by every other package.
// It is the contract between the calculation, storage, export and UI parts.
package model

import "time"

// Body is a point placed in the zodiac.
type Body string

const (
	Lagna   Body = "Lagna"
	Sun     Body = "Sun"
	Moon    Body = "Moon"
	Mars    Body = "Mars"
	Mercury Body = "Mercury"
	Jupiter Body = "Jupiter"
	Venus   Body = "Venus"
	Saturn  Body = "Saturn"
	Rahu    Body = "Rahu"
	Ketu    Body = "Ketu"
	Uranus  Body = "Uranus"

	Neptune Body = "Neptune"
	Pluto   Body = "Pluto"
	Tenth   Body = "Tenth" // ทศมลัคนา, the point of the ecliptic on the meridian
)

// Planets lists every body except the lagna, in Thai numeral order.
var Planets = []Body{Sun, Moon, Mars, Mercury, Jupiter, Venus, Saturn, Rahu, Ketu, Uranus}

// Extras are the points of a birth chart that Suriyayat does not know. They are
// shown with their sign, house and standard, but take no part in yogas, aspects,
// transits or any other rule.
var Extras = []Body{Neptune, Pluto, Tenth}

// BirthData is what the user enters. Year is CE (not BE).
type BirthData struct {
	ID       int64   `json:"id"`
	Name     string  `json:"name"`
	Year     int     `json:"year"`
	Month    int     `json:"month"`
	Day      int     `json:"day"`
	Hour     int     `json:"hour"`
	Minute   int     `json:"minute"`
	Lat      float64 `json:"lat"`
	Lon      float64 `json:"lon"`
	Place    string  `json:"place"`
	Timezone string  `json:"timezone"` // IANA name, for example Asia/Bangkok
}

// Position is a raw sidereal position from the engine.
type Position struct {
	Body       Body    `json:"body"`
	Longitude  float64 `json:"longitude"` // 0 <= x < 360
	Speed      float64 `json:"speed"`     // degrees per day, negative when retrograde
	Retrograde bool    `json:"retrograde"`
}

// Placement is a position read inside one chart (D1, D3 or D9).
// Sign, House, Nakshatra and Pada are 1-based.
type Placement struct {
	Position
	Sign         int      `json:"sign"`
	DegreeInSign float64  `json:"degreeInSign"`
	House        int      `json:"house"`
	Nakshatra    int      `json:"nakshatra"`
	Pada         int      `json:"pada"`
	Dignities    []string `json:"dignities"` // Thai names, empty when none
	Combust      bool     `json:"combust"`
	Poison       string   `json:"poison"`    // ตรียางค์พิษ in D1, "" when none and in D3 and D9
	Lordships    []int    `json:"lordships"` // houses this body rules
}

// Aspect is an angle between two bodies.
type Aspect struct {
	A     Body    `json:"a"`
	B     Body    `json:"b"`
	Angle int     `json:"angle"` // 0, 60, 90, 120 or 180
	Orb   float64 `json:"orb"`   // distance from the exact angle
}

// Yoga is a detected combination.
type Yoga struct {
	Name        string `json:"name"`
	Bodies      []Body `json:"bodies"`
	House       int    `json:"house"`
	Good        bool   `json:"good"`
	Description string `json:"description"`

	// Thai marks a rule of the Thai books; the others come from Indian ones.
	Thai bool `json:"thai"`
	// Effect is what the yoga does, or in short what it is where no source for
	// an effect was found. It is the same for every match of one rule.
	Effect string `json:"effect"`
	// Reasons say step by step how the rule is met, Note what else to know.
	Reasons []string `json:"reasons"`
	Note    string   `json:"note"`
	// Lords are the houses that take part through their lords, and With the
	// bodies the rule looks at beside Bodies, such as the one it counts from.
	Lords []int  `json:"lords"`
	With  []Body `json:"with"`
}

// Division is one complete wheel.
type Division struct {
	Name       string      `json:"name"` // D1, D3 or D9
	LagnaSign  int         `json:"lagnaSign"`
	Placements []Placement `json:"placements"` // lagna first, then Planets order
	Extras     []Placement `json:"extras"`     // Extras order; empty when not asked for
	Aspects    []Aspect    `json:"aspects"`
	Yogas      []Yoga      `json:"yogas"`
}

// Dasha is one Vimshottari period. Sub is empty at the lowest level.
type Dasha struct {
	Lord  Body      `json:"lord"`
	Start time.Time `json:"start"`
	End   time.Time `json:"end"`
	Sub   []Dasha   `json:"sub"`
}

// TaksaPlace is one of the eight Taksa positions.
type TaksaPlace struct {
	Name    string   `json:"name"`    // บริวาร, อายุ, เดช, ศรี, มูละ, อุตสาหะ, มนตรี, กาลกิณี
	Body    Body     `json:"body"`    // ruling planet
	Letters []string `json:"letters"` // Thai letters that belong to the planet
	Meaning string   `json:"meaning"`
}

// TaksaAge is the planet a given year of life falls on (ทักษาจร).
type TaksaAge struct {
	Age   int    `json:"age"` // ย่าง (running) age
	Body  Body   `json:"body"`
	Place string `json:"place"`
	// Centre marks a year on the middle of the table, where Jupiter stands in.
	Centre bool `json:"centre"`
}

// Taksa is the full Taksa reading.
type Taksa struct {
	BirthBody     Body         `json:"birthBody"`
	BirthDayName  string       `json:"birthDayName"`
	BeforeSunrise bool         `json:"beforeSunrise"` // counted as the previous day
	Places        []TaksaPlace `json:"places"`
	Ages          []TaksaAge   `json:"ages"`
}

// Chart is everything calculated for one person or one moment.
type Chart struct {
	Birth  BirthData `json:"birth"`
	Moment time.Time `json:"moment"` // UTC
	D1     Division  `json:"d1"`
	D3     Division  `json:"d3"`
	D9     Division  `json:"d9"`
	Dashas []Dasha   `json:"dashas"`
	Taksa  *Taksa    `json:"taksa"`
}

// ScanRequest asks for the events of some transiting bodies in a period.
type ScanRequest struct {
	Natal  BirthData `json:"natal"`
	From   time.Time `json:"from"`
	To     time.Time `json:"to"`
	Bodies []Body    `json:"bodies"`
}

// Pace is how a planet moves as the Earth sees it.
type Pace string

const (
	PaceUsual Pace = "usual" // ปกติ
	PaceBack  Pace = "back"  // พักร, backward
	PaceSlow  Pace = "slow"  // มนท์, slower than usual
	PaceFast  Pace = "fast"  // เสริด, faster than usual
)

// EventKind is what happened to a transiting body.
type EventKind string

const (
	Ingress    EventKind = "ingress"    // it entered another sign
	Retrograde EventKind = "retrograde" // it turned backward
	Direct     EventKind = "direct"     // it turned forward again
)

// TransitEvent is one event found by the scanner. Transit is read from the same
// position that raised the event, with its house counted from the natal lagna.
type TransitEvent struct {
	Kind     EventKind `json:"kind"`
	Time     time.Time `json:"time"` // UTC, to the minute
	Body     Body      `json:"body"`
	FromSign int       `json:"fromSign"` // same as ToSign unless Kind is Ingress
	ToSign   int       `json:"toSign"`
	Transit  Placement `json:"transit"`
	Aspects  []Aspect  `json:"aspects"` // A is the transiting body, B the natal one
}

// ScanResult is the answer to a ScanRequest, with events in time order.
type ScanResult struct {
	Request ScanRequest    `json:"request"`
	Natal   Chart          `json:"natal"`
	Events  []TransitEvent `json:"events"`
}
