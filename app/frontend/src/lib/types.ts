// The Go types the UI sees. Source: app/internal/model and docs/ui-contract.md.
// Go sends null for an empty list in a few places, so those are marked.

export type Body =
  | 'Lagna' | 'Sun' | 'Moon' | 'Mars' | 'Mercury' | 'Jupiter'
  | 'Venus' | 'Saturn' | 'Rahu' | 'Ketu' | 'Uranus'
  | Extra

/** Shown in the tables of a birth chart only: no transit, aspect or yoga has them. */
export type Extra = 'Neptune' | 'Pluto' | 'Tenth'

/** Every body except the lagna, in Thai numeral order. */
export const PLANETS: Body[] = [
  'Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu', 'Uranus',
]

export interface BirthData {
  id: number
  name: string
  year: number // CE
  month: number
  day: number
  hour: number
  minute: number
  lat: number
  lon: number
  place: string
  timezone: string
}

export interface Placement {
  body: Body
  longitude: number
  speed: number
  retrograde: boolean
  sign: number // 1-12
  degreeInSign: number
  house: number
  nakshatra: number
  pada: number
  dignities: string[] | null
  combust: boolean
  poison: string // ตรียางค์พิษ in D1, "" when none
  lordships: number[] | null
}

export interface Aspect {
  a: Body
  b: Body
  angle: number
  orb: number
}

export interface Yoga {
  name: string
  bodies: Body[] | null
  house: number
  good: boolean
  description: string
  thai: boolean // a rule of the Thai books; the others are Indian
  effect: string // the same for every match of one rule
  reasons: string[] // step by step, how the rule is met
  note: string
  lords: number[] // houses that take part through their lords
  with: Body[] // what the rule looks at beside bodies
}

export interface Division {
  name: string
  lagnaSign: number
  placements: Placement[]
  extras: Placement[] // Neptune, Pluto and the tenth lagna; empty in a transit
  aspects: Aspect[] | null
  yogas: Yoga[] | null
}

export interface Dasha {
  lord: Body
  start: string
  end: string
  sub: Dasha[] | null
}

export interface TaksaPlace {
  name: string
  body: Body
  letters: string[]
  meaning: string
}

export interface TaksaAge {
  age: number
  body: Body
  place: string
  centre: boolean
}

export interface Taksa {
  birthBody: Body
  birthDayName: string
  beforeSunrise: boolean
  places: TaksaPlace[]
  ages: TaksaAge[]
}

export interface Chart {
  birth: BirthData
  moment: string
  d1: Division
  d3: Division
  d9: Division
  dashas: Dasha[]
  taksa: Taksa | null
}

export interface TanuSet {
  body: Body
  lagnaSign: number
  lagnaLord: Body
  lagnaLordSign: number
  firstCount: number
  host: Body
  hostSign: number
  secondCount: number
  product: number
  remainder: number
}

export interface Period {
  body: Body
  startAge: number
  endAge: number
  sub: Period[] | null
}

export interface Mark {
  text: string
  tone: string // strong, weak or plain
  why?: string // the rule that gave it, in the planet table only
}

export interface PlanetRow {
  body: Body
  name: string
  numeral: string
  sign: string
  degree: string
  drekkana: string
  poison: string // ตรียางค์พิษ, "" when none
  poisonWhy: string // which decanate it is
  navamsa: string
  nakshatra: string
  rerk: string
  pada: number
  house: string
  lordships: string[] | null
  marks: Mark[] | null
}

export interface ChartView {
  chart: Chart
  tanuSet: TanuSet
  lifePeriods: Period[]
  rows: PlanetRow[] // of D1
  divided: Record<'d3' | 'd9', PlanetRow[]> // the same table for the other wheels
  tables: Record<'d1' | 'd3' | 'd9', WheelTable>
}

/** One wheel as a table, ready to show. */
export interface WheelTable {
  rows: WheelRow[] // lagna, PLANETS, then Neptune, Pluto and Tenth
  houses: HouseRow[] // 1-12
}

export interface WheelRow {
  body: Body
  name: string
  numeral: string
  sign: string
  degree: string // "" in d3 and d9
  house: number
  houseName: string
  lords: string[] // rulers of the house it stands in
  status: Mark[]
  poison: string // d3 only, "" when none
}

export interface HouseRow {
  house: number
  name: string
  sign: string
  lords: string[]
}

/** One Thai rule of ดวงสมพงศ์. Not met says nothing about the two people. */
export interface Rule {
  key: string
  name: string
  division: 'd1' | 'd9'
  a: string
  b: string
  relation: string // "" when there is nothing to name
  met: boolean
  text: string // "" unless met
}

export interface CompareView {
  a: ChartView
  b: ChartView
  rules: Rule[]
  aspects: Aspect[] | null
}

export interface Transit {
  moment: string
  lagnaSign: number
  placements: Placement[]
  aspects: Aspect[] | null
}

export interface ScanRequest {
  natal: BirthData
  from: string
  to: string
  bodies: Body[]
}

export interface TransitEvent {
  kind: 'ingress' | 'retrograde' | 'direct'
  time: string
  body: Body
  fromSign: number
  toSign: number
  transit: Placement
  aspects: Aspect[] | null
}

export interface ScanResult {
  request: ScanRequest
  natal: Chart
  events: TransitEvent[] | null
}

export interface NamePlace {
  name: string
  body: Body
  letters: string[] | null
  count: number
}

export interface NameCheck {
  name: string
  places: NamePlace[]
  hasKalakini: boolean
  firstConsonant: string
  firstPlace: string
  unknown: string[] | null
}

export interface RowNote {
  id: number
  name: string
  reason: string
}

export interface ImportResult {
  imported: number
  present: number
  skipped: RowNote[] | null
  adjusted: RowNote[] | null
}

export interface Names {
  signs: string[]
  houses: string[]
  nakshatras: string[]
  rerks: string[]
  bodies: Record<Body, string>
  numerals: Record<Body, string>
}

export interface Place {
  name: string
  province: string
  lat: number
  lon: number
  timezone: string
}

export interface ExportOptions {
  sections: string[] | null // null means everything
  columns: string[] | null
}

export type Report = 'natal' | 'compare' | 'transit' | 'scan'
export type Format = 'pdf' | 'md' | 'json' | 'ics'

export interface ExportRequest {
  report: Report
  format: Format
  a: BirthData
  b: BirthData | null
  at: string | null
  scan: ScanResult | null
  options: ExportOptions
}

export interface ExportResult {
  path: string
  cancelled: boolean
}

export interface LibraryStatus {
  state: 'ok' | 'damaged' | 'locked' | 'readonly' | 'newer' | 'other'
  path: string // the chart file
  kept: string // after ResetLibrary: where the damaged file is now
}

export interface UpdateInfo {
  current: string
  version: string // the newer version, '' when there is none
  notes: string // plain text
  size: number // bytes, 0 when not known
  manual: string // why only the download page helps, '' when DownloadUpdate works
}

export interface ZoneOffset {
  from: number // Unix seconds from which it holds
  seconds: number // east of UTC
}

/** How a planet moves as the Earth sees it: ปกติ, พักร, มนท์ or เสริด. */
export type Pace = 'usual' | 'back' | 'slow' | 'fast'
