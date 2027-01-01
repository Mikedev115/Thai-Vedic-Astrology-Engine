package apicore

import (
	"errors"
	"time"
	"unicode/utf8"

	"aetoxastro/internal/chart"
	"aetoxastro/internal/engine"
	"aetoxastro/internal/export"
	"aetoxastro/internal/model"
	"aetoxastro/internal/places"
	"aetoxastro/internal/reading"
	"aetoxastro/internal/view"
)

// MaxText is the longest name, place or search the service accepts.
const MaxText = 200

// CheckText refuses a text longer than MaxText characters.
func CheckText(texts ...string) error {
	for _, s := range texts {
		if utf8.RuneCountInString(s) > MaxText {
			return Say("ข้อความยาวเกินไป ใส่ได้ไม่เกิน 200 ตัวอักษร")
		}
	}
	return nil
}

// TextsOf converts a list of string kinds to plain strings.
func TextsOf[T ~string](list []T) []string {
	out := make([]string, len(list))
	for i, x := range list {
		out[i] = string(x)
	}
	return out
}

// NamesOf converts a list of strings to a list of string kinds.
func NamesOf[T ~string](list []string) []T {
	if list == nil {
		return nil // everything, while an empty list means nothing
	}
	out := make([]T, len(list))
	for i, x := range list {
		out[i] = T(x)
	}
	return out
}

// FormatOf checks the format of an export request.
func FormatOf(req ExportRequest) (export.Format, error) {
	format := export.Format(req.Format)
	switch format {
	case export.FormatPDF, export.FormatMarkdown, export.FormatJSON:
		return format, nil
	case export.FormatICS:
		if req.Report != "scan" {
			return "", Say("ส่งออกเป็นไฟล์ชนิดนี้ไม่ได้")
		}
		return format, nil
	}
	return "", Say("ส่งออกเป็นไฟล์ชนิดนี้ไม่ได้")
}

// ReportOf builds the report an export request describes.
func ReportOf(req ExportRequest) (export.Report, error) {
	o := export.Options{
		Sections: NamesOf[export.Section](req.Options.Sections),
		Columns:  NamesOf[export.Column](req.Options.Columns),
	}
	missing := &export.Error{Kind: export.BadInput, Err: errors.New("part of the request is missing")}
	if req.Report == "scan" {
		if req.Scan == nil {
			return nil, missing
		}
		return export.Scan{Result: *req.Scan, Options: o}, nil
	}

	if err := CheckText(req.A.Name, req.A.Place); err != nil {
		return nil, err
	}
	first, err := reading.Of(req.A)
	if err != nil {
		if req.Report == "compare" {
			err = About("ดวงที่หนึ่ง", err)
		}
		return nil, err
	}
	switch req.Report {
	case "natal":
		return export.Natal{Chart: first, Options: o}, nil
	case "compare":
		if req.B == nil {
			return nil, missing
		}
		if err := CheckText(req.B.Name, req.B.Place); err != nil {
			return nil, err
		}
		second, err := reading.Of(*req.B)
		if err != nil {
			return nil, About("ดวงที่สอง", err)
		}
		return export.NewCompatibility(first, second, o)
	case "transit":
		if req.At == nil {
			return nil, missing
		}
		sky, err := skyOf(req.A, *req.At)
		if err != nil {
			return nil, err
		}
		return export.NewTransit(first, sky, 0, o) // 0 is the orb of scan.At too
	}
	return nil, Say("ไม่รู้จักรายงานชนิดนี้")
}

// skyOf is the chart of a moment in the birth timezone. It does not go through
// the clock time, which is ambiguous in the hour when clocks go back.
func skyOf(natal model.BirthData, at time.Time) (model.Chart, error) {
	loc, err := time.LoadLocation(natal.Timezone)
	if err != nil {
		return model.Chart{}, err
	}
	pos, err := engine.Positions(at)
	if err != nil {
		return model.Chart{}, err
	}
	lagna, err := engine.Lagna(at, natal.Lat, natal.Lon)
	if err != nil {
		return model.Chart{}, err
	}
	local := at.In(loc)
	return chart.Build(model.BirthData{
		Year: local.Year(), Month: int(local.Month()), Day: local.Day(), Hour: local.Hour(), Minute: local.Minute(),
		Lat: natal.Lat, Lon: natal.Lon, Timezone: natal.Timezone,
	}, at.UTC(), lagna, pos)
}

// PlaceList turns the places of internal/places into the wire type.
func PlaceList(found []places.Place) []Place {
	out := make([]Place, len(found))
	for i, p := range found {
		out[i] = Place(p)
	}
	return out
}

// viewOf is a small indirection so the view package stays imported once.
func viewOf(c model.Chart) (ChartView, error) { return view.Of(c) }
