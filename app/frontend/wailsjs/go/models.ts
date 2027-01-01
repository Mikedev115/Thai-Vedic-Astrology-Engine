export namespace apicore {
	
	export class CompareView {
	    a: view.View;
	    b: view.View;
	    rules: chart.Rule[];
	    aspects: model.Aspect[];
	
	    static createFrom(source: any = {}) {
	        return new CompareView(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.a = this.convertValues(source["a"], view.View);
	        this.b = this.convertValues(source["b"], view.View);
	        this.rules = this.convertValues(source["rules"], chart.Rule);
	        this.aspects = this.convertValues(source["aspects"], model.Aspect);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class ExportOptions {
	    sections: string[];
	    columns: string[];
	
	    static createFrom(source: any = {}) {
	        return new ExportOptions(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.sections = source["sections"];
	        this.columns = source["columns"];
	    }
	}
	export class ExportRequest {
	    report: string;
	    format: string;
	    a: model.BirthData;
	    b?: model.BirthData;
	    at?: time.Time;
	    scan?: model.ScanResult;
	    options: ExportOptions;
	
	    static createFrom(source: any = {}) {
	        return new ExportRequest(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.report = source["report"];
	        this.format = source["format"];
	        this.a = this.convertValues(source["a"], model.BirthData);
	        this.b = this.convertValues(source["b"], model.BirthData);
	        this.at = this.convertValues(source["at"], time.Time);
	        this.scan = this.convertValues(source["scan"], model.ScanResult);
	        this.options = this.convertValues(source["options"], ExportOptions);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class ExportResult {
	    path: string;
	    cancelled: boolean;
	
	    static createFrom(source: any = {}) {
	        return new ExportResult(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.path = source["path"];
	        this.cancelled = source["cancelled"];
	    }
	}
	export class LibraryStatus {
	    state: string;
	    path: string;
	    kept: string;
	
	    static createFrom(source: any = {}) {
	        return new LibraryStatus(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.state = source["state"];
	        this.path = source["path"];
	        this.kept = source["kept"];
	    }
	}
	export class Names {
	    signs: string[];
	    houses: string[];
	    nakshatras: string[];
	    rerks: string[];
	    bodies: Record<string, string>;
	    numerals: Record<string, string>;
	
	    static createFrom(source: any = {}) {
	        return new Names(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.signs = source["signs"];
	        this.houses = source["houses"];
	        this.nakshatras = source["nakshatras"];
	        this.rerks = source["rerks"];
	        this.bodies = source["bodies"];
	        this.numerals = source["numerals"];
	    }
	}
	export class UpdateInfo {
	    current: string;
	    version: string;
	    notes: string;
	    size: number;
	    manual: string;
	
	    static createFrom(source: any = {}) {
	        return new UpdateInfo(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.current = source["current"];
	        this.version = source["version"];
	        this.notes = source["notes"];
	        this.size = source["size"];
	        this.manual = source["manual"];
	    }
	}

}

export namespace chart {
	
	export class Rule {
	    key: string;
	    name: string;
	    division: string;
	    a: string;
	    b: string;
	    relation: string;
	    met: boolean;
	    text: string;
	
	    static createFrom(source: any = {}) {
	        return new Rule(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.key = source["key"];
	        this.name = source["name"];
	        this.division = source["division"];
	        this.a = source["a"];
	        this.b = source["b"];
	        this.relation = source["relation"];
	        this.met = source["met"];
	        this.text = source["text"];
	    }
	}
	export class TanuSet {
	    body: string;
	    lagnaSign: number;
	    lagnaLord: string;
	    lagnaLordSign: number;
	    firstCount: number;
	    host: string;
	    hostSign: number;
	    secondCount: number;
	    product: number;
	    remainder: number;
	
	    static createFrom(source: any = {}) {
	        return new TanuSet(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.body = source["body"];
	        this.lagnaSign = source["lagnaSign"];
	        this.lagnaLord = source["lagnaLord"];
	        this.lagnaLordSign = source["lagnaLordSign"];
	        this.firstCount = source["firstCount"];
	        this.host = source["host"];
	        this.hostSign = source["hostSign"];
	        this.secondCount = source["secondCount"];
	        this.product = source["product"];
	        this.remainder = source["remainder"];
	    }
	}

}

export namespace main {
	
	export class Place {
	    name: string;
	    province: string;
	    lat: number;
	    lon: number;
	    timezone: string;
	
	    static createFrom(source: any = {}) {
	        return new Place(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.name = source["name"];
	        this.province = source["province"];
	        this.lat = source["lat"];
	        this.lon = source["lon"];
	        this.timezone = source["timezone"];
	    }
	}
	export class ZoneOffset {
	    from: number;
	    seconds: number;
	
	    static createFrom(source: any = {}) {
	        return new ZoneOffset(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.from = source["from"];
	        this.seconds = source["seconds"];
	    }
	}

}

export namespace model {
	
	export class Aspect {
	    a: string;
	    b: string;
	    angle: number;
	    orb: number;
	
	    static createFrom(source: any = {}) {
	        return new Aspect(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.a = source["a"];
	        this.b = source["b"];
	        this.angle = source["angle"];
	        this.orb = source["orb"];
	    }
	}
	export class BirthData {
	    id: number;
	    name: string;
	    year: number;
	    month: number;
	    day: number;
	    hour: number;
	    minute: number;
	    lat: number;
	    lon: number;
	    place: string;
	    timezone: string;
	
	    static createFrom(source: any = {}) {
	        return new BirthData(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.name = source["name"];
	        this.year = source["year"];
	        this.month = source["month"];
	        this.day = source["day"];
	        this.hour = source["hour"];
	        this.minute = source["minute"];
	        this.lat = source["lat"];
	        this.lon = source["lon"];
	        this.place = source["place"];
	        this.timezone = source["timezone"];
	    }
	}
	export class TaksaAge {
	    age: number;
	    body: string;
	    place: string;
	    centre: boolean;
	
	    static createFrom(source: any = {}) {
	        return new TaksaAge(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.age = source["age"];
	        this.body = source["body"];
	        this.place = source["place"];
	        this.centre = source["centre"];
	    }
	}
	export class TaksaPlace {
	    name: string;
	    body: string;
	    letters: string[];
	    meaning: string;
	
	    static createFrom(source: any = {}) {
	        return new TaksaPlace(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.name = source["name"];
	        this.body = source["body"];
	        this.letters = source["letters"];
	        this.meaning = source["meaning"];
	    }
	}
	export class Taksa {
	    birthBody: string;
	    birthDayName: string;
	    beforeSunrise: boolean;
	    places: TaksaPlace[];
	    ages: TaksaAge[];
	
	    static createFrom(source: any = {}) {
	        return new Taksa(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.birthBody = source["birthBody"];
	        this.birthDayName = source["birthDayName"];
	        this.beforeSunrise = source["beforeSunrise"];
	        this.places = this.convertValues(source["places"], TaksaPlace);
	        this.ages = this.convertValues(source["ages"], TaksaAge);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class Dasha {
	    lord: string;
	    start: time.Time;
	    end: time.Time;
	    sub: Dasha[];
	
	    static createFrom(source: any = {}) {
	        return new Dasha(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.lord = source["lord"];
	        this.start = this.convertValues(source["start"], time.Time);
	        this.end = this.convertValues(source["end"], time.Time);
	        this.sub = this.convertValues(source["sub"], Dasha);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class Yoga {
	    name: string;
	    bodies: string[];
	    house: number;
	    good: boolean;
	    description: string;
	    thai: boolean;
	    effect: string;
	    reasons: string[];
	    note: string;
	    lords: number[];
	    with: string[];
	
	    static createFrom(source: any = {}) {
	        return new Yoga(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.name = source["name"];
	        this.bodies = source["bodies"];
	        this.house = source["house"];
	        this.good = source["good"];
	        this.description = source["description"];
	        this.thai = source["thai"];
	        this.effect = source["effect"];
	        this.reasons = source["reasons"];
	        this.note = source["note"];
	        this.lords = source["lords"];
	        this.with = source["with"];
	    }
	}
	export class Placement {
	    body: string;
	    longitude: number;
	    speed: number;
	    retrograde: boolean;
	    sign: number;
	    degreeInSign: number;
	    house: number;
	    nakshatra: number;
	    pada: number;
	    dignities: string[];
	    combust: boolean;
	    poison: string;
	    lordships: number[];
	
	    static createFrom(source: any = {}) {
	        return new Placement(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.body = source["body"];
	        this.longitude = source["longitude"];
	        this.speed = source["speed"];
	        this.retrograde = source["retrograde"];
	        this.sign = source["sign"];
	        this.degreeInSign = source["degreeInSign"];
	        this.house = source["house"];
	        this.nakshatra = source["nakshatra"];
	        this.pada = source["pada"];
	        this.dignities = source["dignities"];
	        this.combust = source["combust"];
	        this.poison = source["poison"];
	        this.lordships = source["lordships"];
	    }
	}
	export class Division {
	    name: string;
	    lagnaSign: number;
	    placements: Placement[];
	    extras: Placement[];
	    aspects: Aspect[];
	    yogas: Yoga[];
	
	    static createFrom(source: any = {}) {
	        return new Division(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.name = source["name"];
	        this.lagnaSign = source["lagnaSign"];
	        this.placements = this.convertValues(source["placements"], Placement);
	        this.extras = this.convertValues(source["extras"], Placement);
	        this.aspects = this.convertValues(source["aspects"], Aspect);
	        this.yogas = this.convertValues(source["yogas"], Yoga);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class Chart {
	    birth: BirthData;
	    moment: time.Time;
	    d1: Division;
	    d3: Division;
	    d9: Division;
	    dashas: Dasha[];
	    taksa?: Taksa;
	
	    static createFrom(source: any = {}) {
	        return new Chart(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.birth = this.convertValues(source["birth"], BirthData);
	        this.moment = this.convertValues(source["moment"], time.Time);
	        this.d1 = this.convertValues(source["d1"], Division);
	        this.d3 = this.convertValues(source["d3"], Division);
	        this.d9 = this.convertValues(source["d9"], Division);
	        this.dashas = this.convertValues(source["dashas"], Dasha);
	        this.taksa = this.convertValues(source["taksa"], Taksa);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	
	
	
	export class ScanRequest {
	    natal: BirthData;
	    from: time.Time;
	    to: time.Time;
	    bodies: string[];
	
	    static createFrom(source: any = {}) {
	        return new ScanRequest(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.natal = this.convertValues(source["natal"], BirthData);
	        this.from = this.convertValues(source["from"], time.Time);
	        this.to = this.convertValues(source["to"], time.Time);
	        this.bodies = source["bodies"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class TransitEvent {
	    kind: string;
	    time: time.Time;
	    body: string;
	    fromSign: number;
	    toSign: number;
	    transit: Placement;
	    aspects: Aspect[];
	
	    static createFrom(source: any = {}) {
	        return new TransitEvent(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.kind = source["kind"];
	        this.time = this.convertValues(source["time"], time.Time);
	        this.body = source["body"];
	        this.fromSign = source["fromSign"];
	        this.toSign = source["toSign"];
	        this.transit = this.convertValues(source["transit"], Placement);
	        this.aspects = this.convertValues(source["aspects"], Aspect);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class ScanResult {
	    request: ScanRequest;
	    natal: Chart;
	    events: TransitEvent[];
	
	    static createFrom(source: any = {}) {
	        return new ScanResult(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.request = this.convertValues(source["request"], ScanRequest);
	        this.natal = this.convertValues(source["natal"], Chart);
	        this.events = this.convertValues(source["events"], TransitEvent);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	
	
	
	

}

export namespace scan {
	
	export class Transit {
	    moment: time.Time;
	    lagnaSign: number;
	    placements: model.Placement[];
	    aspects: model.Aspect[];
	
	    static createFrom(source: any = {}) {
	        return new Transit(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.moment = this.convertValues(source["moment"], time.Time);
	        this.lagnaSign = source["lagnaSign"];
	        this.placements = this.convertValues(source["placements"], model.Placement);
	        this.aspects = this.convertValues(source["aspects"], model.Aspect);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}

}

export namespace store {
	
	export class RowNote {
	    id: number;
	    name: string;
	    reason: string;
	
	    static createFrom(source: any = {}) {
	        return new RowNote(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.name = source["name"];
	        this.reason = source["reason"];
	    }
	}
	export class ImportResult {
	    imported: number;
	    present: number;
	    skipped: RowNote[];
	    adjusted: RowNote[];
	
	    static createFrom(source: any = {}) {
	        return new ImportResult(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.imported = source["imported"];
	        this.present = source["present"];
	        this.skipped = this.convertValues(source["skipped"], RowNote);
	        this.adjusted = this.convertValues(source["adjusted"], RowNote);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}

}

export namespace taksa {
	
	export class NamePlace {
	    name: string;
	    body: string;
	    letters: string[];
	    count: number;
	
	    static createFrom(source: any = {}) {
	        return new NamePlace(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.name = source["name"];
	        this.body = source["body"];
	        this.letters = source["letters"];
	        this.count = source["count"];
	    }
	}
	export class NameCheck {
	    name: string;
	    places: NamePlace[];
	    hasKalakini: boolean;
	    firstConsonant: string;
	    firstPlace: string;
	    unknown: string[];
	
	    static createFrom(source: any = {}) {
	        return new NameCheck(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.name = source["name"];
	        this.places = this.convertValues(source["places"], NamePlace);
	        this.hasKalakini = source["hasKalakini"];
	        this.firstConsonant = source["firstConsonant"];
	        this.firstPlace = source["firstPlace"];
	        this.unknown = source["unknown"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	
	export class Period {
	    body: string;
	    startAge: number;
	    endAge: number;
	    sub: Period[];
	
	    static createFrom(source: any = {}) {
	        return new Period(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.body = source["body"];
	        this.startAge = source["startAge"];
	        this.endAge = source["endAge"];
	        this.sub = this.convertValues(source["sub"], Period);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}

}

export namespace time {
	
	export class Time {
	
	
	    static createFrom(source: any = {}) {
	        return new Time(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	
	    }
	}

}

export namespace view {
	
	export class Mark {
	    text: string;
	    tone: string;
	    why?: string;
	
	    static createFrom(source: any = {}) {
	        return new Mark(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.text = source["text"];
	        this.tone = source["tone"];
	        this.why = source["why"];
	    }
	}
	export class Row {
	    body: string;
	    name: string;
	    numeral: string;
	    sign: string;
	    degree: string;
	    drekkana: string;
	    poison: string;
	    poisonWhy: string;
	    navamsa: string;
	    nakshatra: string;
	    rerk: string;
	    pada: number;
	    house: string;
	    lordships: string[];
	    marks: Mark[];
	
	    static createFrom(source: any = {}) {
	        return new Row(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.body = source["body"];
	        this.name = source["name"];
	        this.numeral = source["numeral"];
	        this.sign = source["sign"];
	        this.degree = source["degree"];
	        this.drekkana = source["drekkana"];
	        this.poison = source["poison"];
	        this.poisonWhy = source["poisonWhy"];
	        this.navamsa = source["navamsa"];
	        this.nakshatra = source["nakshatra"];
	        this.rerk = source["rerk"];
	        this.pada = source["pada"];
	        this.house = source["house"];
	        this.lordships = source["lordships"];
	        this.marks = this.convertValues(source["marks"], Mark);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class Divided {
	    d3: Row[];
	    d9: Row[];
	
	    static createFrom(source: any = {}) {
	        return new Divided(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.d3 = this.convertValues(source["d3"], Row);
	        this.d9 = this.convertValues(source["d9"], Row);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class HouseRow {
	    house: number;
	    name: string;
	    sign: string;
	    lords: string[];
	
	    static createFrom(source: any = {}) {
	        return new HouseRow(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.house = source["house"];
	        this.name = source["name"];
	        this.sign = source["sign"];
	        this.lords = source["lords"];
	    }
	}
	
	
	export class WheelRow {
	    body: string;
	    name: string;
	    numeral: string;
	    sign: string;
	    degree: string;
	    house: number;
	    houseName: string;
	    lords: string[];
	    status: Mark[];
	    poison: string;
	
	    static createFrom(source: any = {}) {
	        return new WheelRow(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.body = source["body"];
	        this.name = source["name"];
	        this.numeral = source["numeral"];
	        this.sign = source["sign"];
	        this.degree = source["degree"];
	        this.house = source["house"];
	        this.houseName = source["houseName"];
	        this.lords = source["lords"];
	        this.status = this.convertValues(source["status"], Mark);
	        this.poison = source["poison"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class WheelTable {
	    rows: WheelRow[];
	    houses: HouseRow[];
	
	    static createFrom(source: any = {}) {
	        return new WheelTable(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.rows = this.convertValues(source["rows"], WheelRow);
	        this.houses = this.convertValues(source["houses"], HouseRow);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class Tables {
	    d1: WheelTable;
	    d3: WheelTable;
	    d9: WheelTable;
	
	    static createFrom(source: any = {}) {
	        return new Tables(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.d1 = this.convertValues(source["d1"], WheelTable);
	        this.d3 = this.convertValues(source["d3"], WheelTable);
	        this.d9 = this.convertValues(source["d9"], WheelTable);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class View {
	    chart: model.Chart;
	    tanuSet: chart.TanuSet;
	    lifePeriods: taksa.Period[];
	    rows: Row[];
	    divided: Divided;
	    tables: Tables;
	
	    static createFrom(source: any = {}) {
	        return new View(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.chart = this.convertValues(source["chart"], model.Chart);
	        this.tanuSet = this.convertValues(source["tanuSet"], chart.TanuSet);
	        this.lifePeriods = this.convertValues(source["lifePeriods"], taksa.Period);
	        this.rows = this.convertValues(source["rows"], Row);
	        this.divided = this.convertValues(source["divided"], Divided);
	        this.tables = this.convertValues(source["tables"], Tables);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	

}

