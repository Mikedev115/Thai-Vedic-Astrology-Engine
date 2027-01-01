package apicore

import (
	"context"
	"errors"
	"fmt"
	"slices"

	"aetoxastro/internal/engine"
	"aetoxastro/internal/export"
	"aetoxastro/internal/places"
	"aetoxastro/internal/scan"
	"aetoxastro/internal/update"
)

// The two sentences the program itself says.
const (
	MsgGeneral  = "เกิดข้อผิดพลาดในโปรแกรม กรุณาลองใหม่อีกครั้ง"
	MsgCanceled = "ยกเลิกแล้ว"
)

// Say is an error whose text is already meant for the user.
type Say string

func (s Say) Error() string { return string(s) }

// Subject names what an error is about, such as one of two charts.
type Subject struct {
	Name string
	Err  error
}

// About wraps err with the name of what it is about.
func About(name string, err error) error { return &Subject{Name: name, Err: err} }

func (s *Subject) Error() string { return s.Name + ": " + s.Err.Error() }
func (s *Subject) Unwrap() error { return s.Err }

// Known is an error of an inner package with its Thai text. Log is true when
// the error is not caused by what the user typed.
type Known struct {
	Err  error
	Text string
	Log  bool
}

// engineKnown, storeKnown and restKnown are the errors of the inner packages
// with their Thai text, in matching order. storeKnown lives in a file built
// per platform, because the SQLite library of internal/store does not build
// for WebAssembly. The first match counts; those with log set are not caused
// by what the user typed.
var engineKnown = []Known{
	{engine.ErrDate, "วันที่หรือเวลาไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง", false},
	{engine.ErrNoSuchTime, "เวลานี้ไม่มีอยู่จริง เพราะวันนั้นมีการหมุนนาฬิกาไปข้างหน้า กรุณาตรวจสอบเวลา", false},
	{engine.ErrTimezone, "ไม่รู้จักเขตเวลานี้ กรุณาเลือกเขตเวลาใหม่", false},
	{engine.ErrPlace, "พิกัดของสถานที่ไม่ถูกต้อง กรุณาเลือกสถานที่ใหม่", false},
	{engine.ErrRange, fmt.Sprintf("คำนวณได้เฉพาะปี พ.ศ. %d ถึง %d", engine.MinYear+543, engine.MaxYear+543), false},
}

var restKnown = []Known{
	{scan.ErrOrder, "วันสิ้นสุดต้องอยู่หลังวันเริ่มต้น", false},
	{scan.ErrTooLong, fmt.Sprintf("ช่วงเวลายาวเกินไป ค้นหาได้ครั้งละไม่เกิน %d ปี", scan.MaxYears), false},
	{scan.ErrNoBodies, "กรุณาเลือกดาวอย่างน้อยหนึ่งดวง", false},
	{scan.ErrBody, "มีดาวที่ค้นหาไม่ได้ในรายการที่เลือก", false},
	{scan.ErrDuplicate, "เลือกดาวซ้ำกัน", false},
	{scan.ErrNatal, "ข้อมูลดวงกำเนิดไม่ครบ", true},

	{places.ErrOffline, "ค้นหาออนไลน์ไม่ได้ กรุณาตรวจการเชื่อมต่ออินเทอร์เน็ต", true},
	{places.ErrTimeout, "เว็บค้นหาสถานที่ตอบช้าเกินไป กรุณาลองใหม่", true},
	{places.ErrService, "เว็บค้นหาสถานที่ใช้ไม่ได้ในขณะนี้ กรุณาลองใหม่ภายหลัง", true},

	{update.ErrRefused, "ที่อยู่ของไฟล์รุ่นใหม่ไม่ใช่ของ GitHub จึงไม่ดาวน์โหลด", true},
	{update.ErrTimeout, "GitHub ตอบช้าเกินไป กรุณาลองใหม่", true},
	{update.ErrOffline, "เชื่อมต่อ GitHub ไม่ได้ กรุณาตรวจการเชื่อมต่ออินเทอร์เน็ต", true},
	{update.ErrBusy, "GitHub จำกัดจำนวนครั้งที่ตรวจจากเครือข่ายนี้ กรุณาลองใหม่ในอีกหนึ่งชั่วโมง", true},
	{update.ErrNoRelease, "ยังไม่มีรุ่นให้ดาวน์โหลดใน GitHub", true},
	{update.ErrService, "GitHub ใช้ไม่ได้ในขณะนี้ กรุณาลองใหม่ภายหลัง", true},
	{update.ErrDamaged, "ไฟล์ที่ดาวน์โหลดไม่ตรงกับต้นฉบับ จึงลบทิ้งแล้ว โปรแกรมเดิมยังใช้ได้ตามปกติ", true},
	{update.ErrDiskFull, "พื้นที่ในดิสก์ไม่พอสำหรับรุ่นใหม่ โปรแกรมเดิมยังใช้ได้ตามปกติ", true},
	{update.ErrFolder, "โฟลเดอร์ที่โปรแกรมอยู่ไม่ให้เขียนไฟล์ จึงอัปเดตจากในโปรแกรมไม่ได้ กรุณาดาวน์โหลดจากหน้าเว็บ", true},
	{update.ErrOldInUse, "ไฟล์ของรุ่นก่อนยังถูกใช้อยู่ กรุณาเปิดเครื่องใหม่แล้วอัปเดตอีกครั้ง", true},
	{update.ErrInstall, "ติดตั้งรุ่นใหม่ไม่สำเร็จ โปรแกรมเดิมยังใช้ได้ตามปกติ", true},
	{update.ErrStart, "เปิดรุ่นใหม่ไม่ได้ จึงกลับมาใช้รุ่นเดิมแล้ว", true},
	{update.ErrBroken, "ติดตั้งไม่สำเร็จ และเปลี่ยนชื่อไฟล์โปรแกรมกลับไม่ได้ ถ้าเปิดโปรแกรมไม่ได้ ให้ลบ .old ออกจากชื่อไฟล์ในโฟลเดอร์ของโปรแกรม", true},

	{context.Canceled, MsgCanceled, false},
}

var known = slices.Concat(engineKnown, storeKnown, restKnown)

// KnownErrors returns the known errors in the order they are matched.
func KnownErrors() []Known { return slices.Clone(known) }

// Translate turns any error into a short Thai sentence. Its second result says
// whether the error belongs in the log.
func Translate(err error) (text string, unexpected bool) {
	if s, ok := errors.AsType[*Subject](err); ok {
		text, unexpected = Translate(s.Err)
		return s.Name + ": " + text, unexpected
	}
	if s, ok := errors.AsType[Say](err); ok {
		return string(s), false
	}
	if e, ok := errors.AsType[*export.Error](err); ok {
		if text := e.Message(); text != "" {
			return text, true
		}
	}
	for _, k := range known {
		if errors.Is(err, k.Err) {
			return k.Text, k.Log
		}
	}
	return MsgGeneral, true
}
