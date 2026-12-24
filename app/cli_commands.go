package main

import (
	"errors"
	"flag"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"slices"
	"strconv"
	"strings"
	"time"

	"aetoxastro/internal/chart"
	"aetoxastro/internal/columns"
	"aetoxastro/internal/engine"
	"aetoxastro/internal/export"
	"aetoxastro/internal/model"
	"aetoxastro/internal/scan"
	"aetoxastro/internal/store"
	"aetoxastro/internal/update"
	"aetoxastro/internal/view"
)

const thaiZone = "Asia/Bangkok"

var commands []command

func init() { // not in the declaration: the help reads the list
	commands = []command{
		{"natal", "<ดวง>", 1, 1, "ดวงกำเนิด", reportNote, natalCommand},
		{"compare", "<ดวง> <ดวง>", 2, 2, "ดวงสมพงษ์ของสองคน", reportNote, compareCommand},
		{"transit", "<ดวง>", 1, 1, "ดาวจรของเวลาหนึ่งเทียบกับดวงกำเนิด", reportNote, transitCommand},
		{"scan", "<ดวง>", 1, 1, "ค้นหาวันที่ดาวย้ายราศี พักร และเลิกพักร เทียบกับดวงกำเนิด", scanNote + "\n" + reportNote, scanCommand},
		{"taksa", "<ดวง>", 1, 1, "ทักษาเดิม ทักษาจร และทักษาเสวยอายุ", "", taksaCommand},
		{"name", "<ชื่อ> <ดวง>", 2, 2, "ตรวจอักษรในชื่อตามทักษา", "", nameCommand},
		{"sky", "", 0, 0, "ดาวบนท้องฟ้าของเวลาหนึ่ง ไม่เทียบกับดวงใด", "", skyCommand},
		{"sky events", "", 0, 0, "ค้นหาวันที่ดาวย้ายราศี พักร และเลิกพักร ไม่เทียบกับดวงใด", scanNote, skyEventsCommand},
		{"sky pace", "", 0, 0, "การเดินของดาวรายวัน: ปกติ พักร มนท์ เสริด", "", skyPaceCommand},
		{"sky path", "", 0, 0, "ลองจิจูดของดาวเป็นช่วงเวลาเท่ากัน", "", skyPathCommand},
		{"people", "[คำค้น]", 0, 1, "รายชื่อดวงในคลัง", "", peopleCommand},
		{"people show", "<ดวง>", 1, 1, "ข้อมูลเกิดของดวงหนึ่ง", "", peopleShowCommand},
		{"people add", "<ข้อมูลเกิด>", 1, 1, "บันทึกดวงใหม่", "ตัวอย่าง: astro people add \"สมชาย 14/5/2533 08:30 @เมืองเชียงใหม่\"", peopleAddCommand},
		{"people edit", "<เลข>", 1, 1, "แก้ไขดวงในคลัง เปลี่ยนเฉพาะที่ใส่", "", peopleEditCommand},
		{"people delete", "<เลข>", 1, 1, "ลบดวงออกจากคลัง", "", peopleDeleteCommand},
		{"people import", "[ไฟล์]", 0, 1, "นำเข้าจากโปรแกรมเดิม ไม่ใส่ไฟล์เพื่อดูว่ามีไฟล์ใด", "", peopleImportCommand},
		{"people status", "", 0, 0, "ตรวจว่าไฟล์คลังดวงใช้ได้หรือไม่", "", peopleStatusCommand},
		{"people reset", "", 0, 0, "เก็บไฟล์คลังดวงที่เสียหายไว้ต่างหาก แล้วเริ่มคลังใหม่", "", peopleResetCommand},
		{"places", "[คำค้น]", 0, 1, "ค้นหาสถานที่เกิด ไม่ใส่คำค้นเพื่อดูทั้งหมด", "", placesCommand},
		{"zone", "<เขตเวลา>", 1, 1, "เวลาต่างจาก UTC ของเขตเวลาในแต่ละยุค", "", zoneCommand},
		{"names", "", 0, 0, "ชื่อไทยของราศี เรือน นักษัตร และดาว พร้อมเลข", "", namesCommand},
		{"update", "", 0, 0, "ตรวจหาและติดตั้งรุ่นใหม่ของ astro.exe", "", updateCommand},
		{"version", "", 0, 0, "เลขรุ่น", "", versionCommand},
	}
}

const (
	reportNote = "ชนิดไฟล์ดูจากนามสกุลของ --out ถ้าไม่ใส่ --format และ --out เป็นโฟลเดอร์ก็ได้ โปรแกรมจะตั้งชื่อไฟล์ให้\n" +
		"หัวข้อ: basicInfo,wheels,planetTable,rules,yogas,aspects,dasha,taksa\n" +
		"คอลัมน์: D1,degrees,D3,D9,nakshatra,house,lordship,dignity"
	scanNote = "ไม่ใส่ --from คือวันนี้ และไม่ใส่ --to หรือ --span คือหนึ่งปี ดาวจันทร์ไม่รวมอยู่ด้วยถ้าไม่เลือก"
)

func ceFlag(f *flag.FlagSet) *bool {
	return f.Bool("ce", false, "ปีที่พิมพ์เป็น ค.ศ.")
}
func jsonFlag(f *flag.FlagSet) *bool { return f.Bool("json", false, "ตอบเป็น JSON") }
func yesFlag(f *flag.FlagSet) *bool {
	return f.Bool("yes", false, "ไม่ต้องถามยืนยัน")
}
func zoneFlag(f *flag.FlagSet) *string {
	return f.String("zone", thaiZone, "`เขตเวลา` ของวันเวลา เช่น Europe/London")
}

// reportFlags are those of every command that makes a report.
type reportFlags struct {
	format, out, sections, columns *string
	json, force                    *bool
}

func newReportFlags(f *flag.FlagSet) reportFlags {
	return reportFlags{
		format:   f.String("format", "", "`ชนิด`: txt, md, json, pdf หรือ ics (ics เฉพาะ scan)"),
		out:      f.String("out", "", "บันทึกลง`ไฟล์`หรือโฟลเดอร์ แทนการแสดงบนจอ"),
		sections: f.String("sections", "", "แสดงเฉพาะ`หัวข้อ` คั่นด้วยจุลภาค"),
		columns:  f.String("columns", "", "แสดงเฉพาะ`คอลัมน์`ของตารางดาว คั่นด้วยจุลภาค"),
		json:     jsonFlag(f),
		force:    f.Bool("force", false, "เขียนทับไฟล์เดิม"),
	}
}

func (r reportFlags) options() (ExportOptions, error) {
	sections, err := parseNames("sections", *r.sections, export.Sections)
	if err != nil {
		return ExportOptions{}, err
	}
	cols, err := parseNames("columns", *r.columns, export.Columns)
	return ExportOptions{Sections: sections, Columns: cols}, err
}

var reportFormats = []export.Format{export.FormatText, export.FormatMarkdown, export.FormatJSON, export.FormatPDF, export.FormatICS}

// target is the format to write and the file, "" for the screen. It is known
// before the slow work.
func (r reportFlags) target(report string) (format export.Format, path string, err error) {
	path = *r.out
	folder := false
	if info, err := os.Stat(path); path != "" && err == nil {
		folder = info.IsDir()
	}
	name := strings.ToLower(strings.TrimPrefix(*r.format, "."))
	switch {
	case *r.json && name != "" && name != string(export.FormatJSON):
		return "", "", usageError("--json ใช้พร้อม --format " + name + " ไม่ได้")
	case *r.json:
		name = string(export.FormatJSON)
	case name == "" && path != "" && !folder:
		name = strings.ToLower(strings.TrimPrefix(filepath.Ext(path), "."))
	}
	if name == "" {
		name = string(export.FormatText)
	}
	format = export.Format(name)
	switch {
	case !slices.Contains(reportFormats, format):
		return "", "", usageError("ไม่รู้จักชนิดไฟล์ “" + name + "” เลือกได้จาก " + strings.Join(textsOf(reportFormats), ","))
	case format == export.FormatICS && report != "scan":
		return "", "", usageError("ics ใช้ได้กับ scan เท่านั้น")
	case format == export.FormatPDF && path == "":
		return "", "", usageError("pdf ต้องบันทึกลงไฟล์ ใส่ --out ด้วย")
	}
	return format, path, nil
}

// report makes a report of the request and writes it to the screen or a file.
func (c *cli) report(r reportFlags, req ExportRequest) error {
	format, path, err := r.target(req.Report)
	if err != nil {
		return err
	}
	if req.Options.Sections == nil && req.Options.Columns == nil {
		if req.Options, err = r.options(); err != nil {
			return err
		}
	}
	return do(c.app, "report", func() error {
		report, err := reportOf(req)
		if err != nil {
			return err
		}
		if path == "" {
			data, err := c.app.exporter.Bytes(c.app.ctx, report, format)
			if err != nil {
				return err
			}
			_, err = c.out.Write(data)
			return err
		}
		if info, err := os.Stat(path); err == nil && info.IsDir() {
			path = filepath.Join(path, export.FileName(report, format))
		}
		if _, err := os.Lstat(path); !errors.Is(err, fs.ErrNotExist) && !*r.force {
			return say("มีไฟล์ " + path + " อยู่แล้ว ใส่ --force เพื่อเขียนทับ")
		}
		done, err := c.app.startWriting()
		if err != nil {
			return err
		}
		defer done()
		if err := c.app.exporter.Write(c.app.ctx, path, report, format); err != nil {
			return err
		}
		fmt.Fprintln(c.out, "บันทึกแล้ว "+path)
		return nil
	})
}

func natalCommand(c *cli, f *flag.FlagSet) func([]string) error {
	ce, r := ceFlag(f), newReportFlags(f)
	return func(args []string) error {
		b, err := c.person(args[0], *ce)
		if err != nil {
			return err
		}
		return c.report(r, ExportRequest{Report: "natal", A: b})
	}
}

func taksaCommand(c *cli, f *flag.FlagSet) func([]string) error {
	ce, asJSON := ceFlag(f), jsonFlag(f)
	return func(args []string) error {
		b, err := c.person(args[0], *ce)
		if err != nil {
			return err
		}
		if *asJSON {
			v, err := c.app.Read(b)
			if err != nil {
				return err
			}
			return c.show(true, map[string]any{"taksa": v.Chart.Taksa, "lifePeriods": v.LifePeriods}, nil)
		}
		none := ""
		text := string(export.FormatText)
		no := false
		return c.report(reportFlags{format: &text, out: &none, json: &no, force: &no},
			ExportRequest{Report: "natal", A: b, Options: ExportOptions{Sections: []string{string(export.SectionTaksa)}}})
	}
}

func compareCommand(c *cli, f *flag.FlagSet) func([]string) error {
	ce, r := ceFlag(f), newReportFlags(f)
	return func(args []string) error {
		a, err := c.person(args[0], *ce)
		if err != nil {
			return about("ดวงที่หนึ่ง", err)
		}
		b, err := c.person(args[1], *ce)
		if err != nil {
			return about("ดวงที่สอง", err)
		}
		return c.report(r, ExportRequest{Report: "compare", A: a, B: &b})
	}
}

func transitCommand(c *cli, f *flag.FlagSet) func([]string) error {
	ce, r := ceFlag(f), newReportFlags(f)
	at := f.String("at", "now", "`วันเวลา`ตามเขตเวลาเกิด เช่น \"2569-12-25 14:30\"")
	return func(args []string) error {
		b, err := c.person(args[0], *ce)
		if err != nil {
			return err
		}
		t, err := parseWhen(*at, b.Timezone, *ce, c.now(), dayStart)
		if err != nil {
			return err
		}
		return c.report(r, ExportRequest{Report: "transit", A: b, At: &t})
	}
}

// periodFlags choose the time and the planets of a search.
type periodFlags struct{ from, to, span, bodies *string }

func newPeriodFlags(f *flag.FlagSet) periodFlags {
	return periodFlags{
		from:   f.String("from", "", "`วัน`เริ่ม"),
		to:     f.String("to", "", "`วัน`สิ้นสุด รวมทั้งวันนั้น"),
		span:   f.String("span", "", "`ช่วง`แทน --to: 30d, 3m หรือ 1y"),
		bodies: f.String("bodies", "", "`ดาว`คั่นด้วยจุลภาค เช่น Mars,เสาร์,8 หรือ all"),
	}
}

func (p periodFlags) request(natal model.BirthData, zone string, ce bool, now time.Time) (model.ScanRequest, error) {
	req := model.ScanRequest{Natal: natal}
	loc, err := zoneOf(zone)
	if err != nil {
		return req, err
	}
	if req.Bodies, err = parseBodies(*p.bodies); err != nil {
		return req, err
	}
	if *p.from == "" {
		req.From, err = wholeDay(dateOf(now.In(loc), zone), dayStart)
	} else {
		req.From, err = parseWhen(*p.from, zone, ce, now, dayStart)
	}
	if err != nil {
		return req, err
	}
	switch {
	case *p.to != "" && *p.span != "":
		return req, usageError("ใช้ --to หรือ --span อย่างใดอย่างหนึ่ง")
	case *p.to != "":
		req.To, err = parseWhen(*p.to, zone, ce, now, dayEnd)
	default:
		span := *p.span
		if span == "" {
			span = "1y"
		}
		var end time.Time
		if end, err = addSpan(req.From.In(loc), span); err == nil {
			req.To, err = wholeDay(dateOf(end, zone), dayEnd)
		}
	}
	return req, err
}

func dateOf(t time.Time, zone string) model.BirthData {
	return model.BirthData{Year: t.Year(), Month: int(t.Month()), Day: t.Day(), Timezone: zone}
}

func zoneOf(zone string) (*time.Location, error) {
	if zone == "" || zone == "Local" { // LoadLocation has its own idea of these
		return nil, engine.ErrTimezone
	}
	loc, err := time.LoadLocation(zone)
	if err != nil {
		return nil, engine.ErrTimezone
	}
	return loc, nil
}

func scanCommand(c *cli, f *flag.FlagSet) func([]string) error {
	ce, r, p := ceFlag(f), newReportFlags(f), newPeriodFlags(f)
	return func(args []string) error {
		if _, _, err := r.target("scan"); err != nil { // before the search
			return err
		}
		if _, err := r.options(); err != nil {
			return err
		}
		b, err := c.person(args[0], *ce)
		if err != nil {
			return err
		}
		req, err := p.request(b, b.Timezone, *ce, c.now())
		if err != nil {
			return err
		}
		result, err := c.app.Scan(req)
		if err != nil {
			return err
		}
		return c.report(r, ExportRequest{Report: "scan", Scan: &result})
	}
}

func skyEventsCommand(c *cli, f *flag.FlagSet) func([]string) error {
	ce, asJSON, zone, p := ceFlag(f), jsonFlag(f), zoneFlag(f), newPeriodFlags(f)
	return func([]string) error {
		req, err := p.request(model.BirthData{}, *zone, *ce, c.now())
		if err != nil {
			return err
		}
		result, err := c.app.Scan(req)
		if err != nil {
			return err
		}
		return c.show(*asJSON, struct {
			From   time.Time            `json:"from"`
			To     time.Time            `json:"to"`
			Bodies []model.Body         `json:"bodies"`
			Events []model.TransitEvent `json:"events"`
		}{req.From, req.To, req.Bodies, result.Events}, func(b *strings.Builder) {
			loc, _ := zoneOf(*zone)
			fmt.Fprintf(b, "%s ถึง %s (%s) พบ %d เหตุการณ์\n\n", momentText(req.From.In(loc)), momentText(req.To.In(loc)), *zone, len(result.Events))
			var rows []columns.Row
			for _, e := range result.Events {
				rows = append(rows, columns.Row{Cells: []string{momentText(e.Time.In(loc)), export.EventText(e),
					chart.SignName(e.Transit.Sign) + " " + view.Degrees(e.Transit.DegreeInSign)}})
			}
			if len(rows) > 0 {
				columns.Table(b, []string{"วันเวลา", "เหตุการณ์", "ตำแหน่ง"}, rows)
			}
		})
	}
}

var paceNames = map[model.Pace]string{
	model.PaceUsual: "ปกติ", model.PaceBack: "พักร", model.PaceSlow: "มนท์", model.PaceFast: "เสริด",
}

func skyCommand(c *cli, f *flag.FlagSet) func([]string) error {
	ce, asJSON, zone := ceFlag(f), jsonFlag(f), zoneFlag(f)
	at := f.String("at", "now", "`วันเวลา` เช่น \"2569-12-25 14:30\"")
	return func([]string) error {
		loc, err := zoneOf(*zone)
		if err != nil {
			return err
		}
		t, err := parseWhen(*at, *zone, *ce, c.now(), dayStart)
		if err != nil {
			return err
		}
		sky, err := c.app.SkyAt(t)
		if err != nil {
			return err
		}
		days, err := c.app.SkyPaces(t, 1)
		if err != nil {
			return err
		}
		return c.show(*asJSON, struct {
			scan.Transit
			Paces map[model.Body]model.Pace `json:"paces"`
		}{sky, byBody(days[0])}, func(b *strings.Builder) {
			fmt.Fprintf(b, "ดาวจร %s (%s)\n\n", momentText(sky.Moment.In(loc)), *zone)
			var rows []columns.Row
			for i, p := range sky.Placements {
				rows = append(rows, columns.Row{Cells: []string{
					bodyText(p.Body), chart.SignName(p.Sign), view.Degrees(p.DegreeInSign),
					chart.NakshatraName(p.Nakshatra), chart.RerkName(p.Nakshatra), strconv.Itoa(p.Pada),
					paceNames[days[0][i]], strings.Join(p.Dignities, ", "),
				}})
			}
			columns.Table(b, []string{"ดาว", "ราศี", "องศา", "นักษัตร", "ฤกษ์", "บาท", "การเดิน", "มาตรฐาน"}, rows)
		})
	}
}

func bodyText(b model.Body) string { return chart.Numeral(b) + " " + chart.BodyName(b) }

// byBody names the values of a list in model.Planets order.
func byBody[T any](list []T) map[model.Body]T {
	out := map[model.Body]T{}
	for i, x := range list {
		out[model.Planets[i]] = x
	}
	return out
}

func planetHead(first string) []string {
	head := []string{first}
	for _, b := range model.Planets {
		head = append(head, bodyText(b))
	}
	return head
}

func checkCount(count int) error {
	if count < 1 || count > maxPath {
		return usageError(fmt.Sprintf("จำนวนต้องอยู่ระหว่าง 1 ถึง %d", maxPath))
	}
	return nil
}

func skyPaceCommand(c *cli, f *flag.FlagSet) func([]string) error {
	ce, asJSON, zone := ceFlag(f), jsonFlag(f), zoneFlag(f)
	from := f.String("from", "now", "`วันเวลา`เริ่ม")
	days := f.Int("days", 30, "`จำนวน`วัน")
	return func([]string) error {
		loc, err := zoneOf(*zone)
		if err == nil {
			err = checkCount(*days)
		}
		if err != nil {
			return err
		}
		t, err := parseWhen(*from, *zone, *ce, c.now(), dayStart)
		if err != nil {
			return err
		}
		found, err := c.app.SkyPaces(t, *days)
		if err != nil {
			return err
		}
		type day struct {
			Time  time.Time                 `json:"time"`
			Paces map[model.Body]model.Pace `json:"paces"`
		}
		out := make([]day, len(found))
		var rows []columns.Row
		for i, list := range found {
			out[i] = day{t.Add(time.Duration(i) * 24 * time.Hour), byBody(list)}
			cells := []string{momentText(out[i].Time.In(loc))}
			for _, p := range list {
				cells = append(cells, paceNames[p])
			}
			rows = append(rows, columns.Row{Cells: cells})
		}
		return c.show(*asJSON, out, func(b *strings.Builder) { columns.Table(b, planetHead("วันเวลา"), rows) })
	}
}

func skyPathCommand(c *cli, f *flag.FlagSet) func([]string) error {
	ce, asJSON, zone := ceFlag(f), jsonFlag(f), zoneFlag(f)
	from := f.String("from", "now", "`วันเวลา`เริ่ม")
	step := f.Int("step", 24*60, "ห่างกันกี่`นาที`")
	count := f.Int("count", 30, "`จำนวน`ครั้ง")
	return func([]string) error {
		loc, err := zoneOf(*zone)
		if err == nil {
			err = checkCount(*count)
		}
		if err != nil {
			return err
		}
		if *step < 1 || *step > 7*24*60 {
			return usageError("--step ต้องอยู่ระหว่าง 1 ถึง 10080 นาที")
		}
		t, err := parseWhen(*from, *zone, *ce, c.now(), dayStart)
		if err != nil {
			return err
		}
		found, err := c.app.SkyPath(t, *step, *count)
		if err != nil {
			return err
		}
		type moment struct {
			Time       time.Time              `json:"time"`
			Longitudes map[model.Body]float64 `json:"longitudes"`
		}
		out := make([]moment, len(found))
		var rows []columns.Row
		for i, list := range found {
			out[i] = moment{t.Add(time.Duration(i**step) * time.Minute), byBody(list)}
			cells := []string{momentText(out[i].Time.In(loc))}
			for _, x := range list {
				cells = append(cells, fmt.Sprintf("%.2f", x))
			}
			rows = append(rows, columns.Row{Cells: cells})
		}
		return c.show(*asJSON, out, func(b *strings.Builder) { columns.Table(b, planetHead("วันเวลา"), rows) })
	}
}

func nameCommand(c *cli, f *flag.FlagSet) func([]string) error {
	ce, asJSON := ceFlag(f), jsonFlag(f)
	return func(args []string) error {
		b, err := c.person(args[1], *ce)
		if err != nil {
			return err
		}
		n, err := c.app.CheckName(args[0], b)
		if err != nil {
			return err
		}
		return c.show(*asJSON, n, func(out *strings.Builder) {
			fmt.Fprintf(out, "%s\n\n", columns.Line(n.Name))
			var rows []columns.Row
			for _, p := range n.Places {
				rows = append(rows, columns.Row{Cells: []string{p.Name, bodyText(p.Body), strconv.Itoa(p.Count), strings.Join(p.Letters, " ")}})
			}
			columns.Table(out, []string{"ภูมิ", "ดาว", "จำนวน", "อักษรในชื่อ"}, rows)
			out.WriteString("\n")
			if n.FirstConsonant != "" {
				fmt.Fprintf(out, "พยัญชนะตัวแรก %s ตกภูมิ%s\n", n.FirstConsonant, n.FirstPlace)
			}
			if n.HasKalakini {
				out.WriteString("มีอักษรกาลกิณี\n")
			} else {
				out.WriteString("ไม่มีอักษรกาลกิณี\n")
			}
			if len(n.Unknown) > 0 {
				fmt.Fprintf(out, "ไม่ได้นับ: %s\n", columns.Line(strings.Join(n.Unknown, " ")))
			}
		})
	}
}

func birthTable(b *strings.Builder, list []model.BirthData) {
	var rows []columns.Row
	for _, p := range list {
		rows = append(rows, columns.Row{Cells: []string{strconv.FormatInt(p.ID, 10), p.Name, birthClock(p), p.Place,
			fmt.Sprintf("%.4f,%.4f,%s", p.Lat, p.Lon, p.Timezone)}})
	}
	columns.Table(b, []string{"เลข", "ชื่อ", "วันเวลาเกิด", "สถานที่", "พิกัดและเขตเวลา"}, rows)
}

func (c *cli) showBirth(asJSON bool, title string, p model.BirthData) error {
	return c.show(asJSON, p, func(b *strings.Builder) {
		b.WriteString(title)
		birthTable(b, []model.BirthData{p})
	})
}

func peopleCommand(c *cli, f *flag.FlagSet) func([]string) error {
	asJSON := jsonFlag(f)
	return func(args []string) error {
		list, err := c.app.People(strings.Join(args, ""))
		if err != nil {
			return err
		}
		return c.show(*asJSON, list, func(b *strings.Builder) {
			if len(list) == 0 {
				b.WriteString("ไม่พบดวงในคลัง\n")
				return
			}
			birthTable(b, list)
		})
	}
}

func peopleShowCommand(c *cli, f *flag.FlagSet) func([]string) error {
	ce, asJSON := ceFlag(f), jsonFlag(f)
	return func(args []string) error {
		p, err := c.person(args[0], *ce)
		if err != nil {
			return err
		}
		return c.showBirth(*asJSON, "", p)
	}
}

func peopleAddCommand(c *cli, f *flag.FlagSet) func([]string) error {
	ce, asJSON := ceFlag(f), jsonFlag(f)
	return func(args []string) error {
		p, err := parseBirth(args[0], *ce)
		if err != nil {
			return err
		}
		if p, err = c.app.SavePerson(p); err != nil {
			return err
		}
		return c.showBirth(*asJSON, "อยู่ในคลังแล้ว\n\n", p)
	}
}

func peopleEditCommand(c *cli, f *flag.FlagSet) func([]string) error {
	ce, asJSON := ceFlag(f), jsonFlag(f)
	name := f.String("name", "", "`ชื่อ`ใหม่")
	date := f.String("date", "", "`วันเกิด`ใหม่ เช่น 14/5/2533")
	clock := f.String("time", "", "`เวลาเกิด`ใหม่ เช่น 08:30")
	place := f.String("place", "", "`สถานที่`ใหม่ เช่น \"ปัว น่าน\"")
	return func(args []string) error {
		p, err := c.saved(args[0])
		if err != nil {
			return err
		}
		before := p
		if *name != "" {
			p.Name = *name
		}
		if *date != "" {
			if p.Year, p.Month, p.Day, err = parseDate(*date, *ce); err != nil {
				return err
			}
		}
		if *clock != "" {
			if p.Hour, p.Minute, err = parseClock(*clock); err != nil {
				return err
			}
		}
		if *place != "" {
			if err := parsePlace(*place, &p); err != nil {
				return err
			}
		}
		if p == before {
			return usageError("ไม่มีอะไรเปลี่ยน ใส่ --name, --date, --time หรือ --place")
		}
		if p, err = c.app.SavePerson(p); err != nil {
			return err
		}
		return c.showBirth(*asJSON, "แก้ไขแล้ว\n\n", p)
	}
}

func peopleDeleteCommand(c *cli, f *flag.FlagSet) func([]string) error {
	yes := yesFlag(f)
	return func(args []string) error {
		p, err := c.saved(args[0]) // a name could mean somebody else
		if err != nil {
			return err
		}
		who := fmt.Sprintf("%d %s %s", p.ID, columns.Line(p.Name), birthClock(p))
		if err := c.confirm("ลบ "+who+" ออกจากคลัง?", *yes); err != nil {
			return err
		}
		if err := c.app.DeletePerson(p.ID); err != nil {
			return err
		}
		fmt.Fprintln(c.out, "ลบแล้ว "+who)
		return nil
	}
}

func peopleImportCommand(c *cli, f *flag.FlagSet) func([]string) error {
	asJSON := jsonFlag(f)
	return func(args []string) error {
		if len(args) == 0 {
			found, err := c.app.OldDatabases()
			if err != nil {
				return err
			}
			return c.show(*asJSON, found, func(b *strings.Builder) {
				if len(found) == 0 {
					b.WriteString("ไม่พบฐานข้อมูลของโปรแกรมเดิม\n")
				}
				for _, p := range found {
					b.WriteString(p + "\n")
				}
			})
		}
		r, err := c.app.ImportOld(args[0])
		if err != nil {
			return err
		}
		return c.show(*asJSON, r, func(b *strings.Builder) { importText(b, r) })
	}
}

func peopleStatusCommand(c *cli, f *flag.FlagSet) func([]string) error {
	asJSON := jsonFlag(f)
	return func([]string) error {
		s, err := c.app.LibraryStatus()
		if err != nil {
			return err
		}
		if err := c.show(*asJSON, s, func(b *strings.Builder) { fmt.Fprintf(b, "%s  %s\n", s.State, s.Path) }); err != nil {
			return err
		}
		if s.State != "ok" { // for scripts, which look at the exit code
			return say("ไฟล์คลังดวงใช้ไม่ได้ตามปกติ (" + s.State + ")")
		}
		return nil
	}
}

func peopleResetCommand(c *cli, f *flag.FlagSet) func([]string) error {
	yes, asJSON := yesFlag(f), jsonFlag(f)
	return func([]string) error {
		if err := c.confirm("เริ่มคลังดวงใหม่แทนไฟล์ที่เสียหาย?", *yes); err != nil {
			return err
		}
		s, err := c.app.ResetLibrary()
		if err != nil {
			return err
		}
		return c.show(*asJSON, s, func(b *strings.Builder) {
			fmt.Fprintf(b, "เริ่มคลังใหม่แล้ว ไฟล์เดิมอยู่ที่ %s\n", s.Kept)
		})
	}
}

func placesCommand(c *cli, f *flag.FlagSet) func([]string) error {
	asJSON := jsonFlag(f)
	online := f.Bool("online", false, "ค้นหาทั่วโลกทางอินเทอร์เน็ต ส่งคำค้นไปที่ OpenStreetMap")
	return func(args []string) error {
		var found []Place
		var err error
		switch {
		case *online && len(args) == 0:
			return usageError("--online ต้องมีคำค้น")
		case *online:
			found, err = c.app.PlacesOnline(args[0])
		case len(args) == 0:
			found, err = c.app.AllPlaces()
		default:
			found, err = c.app.Places(args[0])
		}
		if err != nil {
			return err
		}
		return c.show(*asJSON, found, func(b *strings.Builder) {
			if len(found) == 0 {
				b.WriteString("ไม่พบสถานที่\n")
				return
			}
			var rows []columns.Row
			for _, p := range found {
				zone := p.Timezone
				if zone == "" {
					zone = "<เขตเวลา>" // not known: the user has to fill it in
				}
				rows = append(rows, columns.Row{Cells: []string{p.Name, p.Province, fmt.Sprintf("%.4f,%.4f,%s", p.Lat, p.Lon, zone)}})
			}
			columns.Table(b, []string{"ชื่อ", "จังหวัดหรือประเทศ", "พิกัดและเขตเวลา ใช้หลัง @ ได้"}, rows)
			if *online {
				b.WriteString("\n© OpenStreetMap contributors\n")
			}
		})
	}
}

func zoneCommand(c *cli, f *flag.FlagSet) func([]string) error {
	asJSON := jsonFlag(f)
	return func(args []string) error {
		list, err := c.app.ZoneOffsets(args[0])
		if err != nil {
			return err
		}
		return c.show(*asJSON, list, func(b *strings.Builder) {
			var rows []columns.Row
			for _, o := range list {
				east := time.Unix(o.From, 0).In(time.FixedZone("", o.Seconds))
				rows = append(rows, columns.Row{Cells: []string{momentText(time.Unix(o.From, 0).UTC()), "UTC" + east.Format("-07:00:05")}})
			}
			columns.Table(b, []string{"ตั้งแต่ (UTC)", "ต่างจาก UTC"}, rows)
		})
	}
}

func namesCommand(c *cli, f *flag.FlagSet) func([]string) error {
	asJSON := jsonFlag(f)
	return func([]string) error {
		n, err := c.app.Names()
		if err != nil {
			return err
		}
		return c.show(*asJSON, n, func(b *strings.Builder) {
			var rows []columns.Row
			for _, x := range []struct {
				title string
				list  []string
			}{{"ราศี", n.Signs}, {"เรือน", n.Houses}, {"นักษัตร", n.Nakshatras}, {"ฤกษ์", n.Rerks}} {
				rows = append(rows, columns.Row{Title: x.title})
				for i, name := range x.list {
					rows = append(rows, columns.Row{Cells: []string{strconv.Itoa(i + 1), name}})
				}
			}
			rows = append(rows, columns.Row{Title: "ดาว"})
			for _, body := range slices.Concat([]model.Body{model.Lagna}, model.Planets, model.Extras) {
				rows = append(rows, columns.Row{Cells: []string{n.Numerals[body], n.Bodies[body], string(body)}})
			}
			columns.Table(b, nil, rows)
		})
	}
}

func versionCommand(c *cli, _ *flag.FlagSet) func([]string) error {
	return func([]string) error {
		fmt.Fprintln(c.out, c.app.AppVersion())
		return nil
	}
}

func updateCommand(c *cli, f *flag.FlagSet) func([]string) error {
	yes, asJSON := yesFlag(f), jsonFlag(f)
	check := f.Bool("check", false, "ตรวจอย่างเดียว ไม่ติดตั้ง")
	return func([]string) error {
		if *asJSON && !*check {
			return usageError("--json ใช้พร้อม --check เท่านั้น")
		}
		c.app.sweepUpdate() // the file that the last update has replaced
		info, err := c.app.CheckUpdate()
		if err != nil {
			return err
		}
		err = c.show(*asJSON, info, func(b *strings.Builder) {
			if info.Version == "" {
				fmt.Fprintf(b, "ใช้รุ่นล่าสุดอยู่แล้ว (%s)\n", info.Current)
				return
			}
			fmt.Fprintf(b, "มีรุ่น %s ตอนนี้ใช้ %s\n%s\n", info.Version, info.Current, info.Notes)
		})
		if err != nil || *check || info.Version == "" {
			return err
		}
		if info.Manual != "" {
			return say(info.Manual + "\n" + update.Page)
		}
		if err := c.confirm("ติดตั้งรุ่น "+info.Version+"?", *yes); err != nil {
			return err
		}
		if err := c.app.DownloadUpdate(); err != nil {
			return err
		}
		if err := c.app.InstallUpdate(); err != nil {
			return err
		}
		fmt.Fprintln(c.out, "ติดตั้งรุ่น "+info.Version+" แล้ว")
		return nil
	}
}

func importText(b *strings.Builder, r store.ImportResult) {
	fmt.Fprintf(b, "นำเข้า %d ดวง มีอยู่แล้ว %d ดวง\n", r.Imported, r.Present)
	for _, x := range []struct {
		title string
		notes []store.RowNote
	}{{"ไม่ได้นำเข้า", r.Skipped}, {"ปรับข้อมูลแล้ว กรุณาตรวจสอบ", r.Adjusted}} {
		if len(x.notes) == 0 {
			continue
		}
		b.WriteString("\n" + x.title + "\n")
		var rows []columns.Row
		for _, n := range x.notes {
			rows = append(rows, columns.Row{Cells: []string{strconv.FormatInt(n.ID, 10), n.Name, n.Reason}})
		}
		columns.Table(b, []string{"เลขเดิม", "ชื่อ", "เหตุผล"}, rows)
	}
}
