package main

import (
	"context"
	"errors"
	"fmt"

	"aetoxastro/internal/engine"
	"aetoxastro/internal/export"
	"aetoxastro/internal/places"
	"aetoxastro/internal/scan"
	"aetoxastro/internal/store"
	"aetoxastro/internal/update"
)

const (
	msgGeneral  = "เกิดข้อผิดพลาดในโปรแกรม กรุณาลองใหม่อีกครั้ง"
	msgCanceled = "ยกเลิกแล้ว"
)

// say is an error whose text is already meant for the user.
type say string

func (s say) Error() string { return string(s) }

// subject names what an error is about, such as one of two charts.
type subject struct {
	name string
	err  error
}

func about(name string, err error) error { return &subject{name, err} }

func (s *subject) Error() string { return s.name + ": " + s.err.Error() }
func (s *subject) Unwrap() error { return s.err }

// known are the errors of the inner packages with their Thai text. The first
// match counts. Those with log set are not caused by what the user typed.
var known = []struct {
	err  error
	text string
	log  bool
}{
	{engine.ErrDate, "วันที่หรือเวลาไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง", false},
	{engine.ErrNoSuchTime, "เวลานี้ไม่มีอยู่จริง เพราะวันนั้นมีการหมุนนาฬิกาไปข้างหน้า กรุณาตรวจสอบเวลา", false},
	{engine.ErrTimezone, "ไม่รู้จักเขตเวลานี้ กรุณาเลือกเขตเวลาใหม่", false},
	{engine.ErrPlace, "พิกัดของสถานที่ไม่ถูกต้อง กรุณาเลือกสถานที่ใหม่", false},
	{engine.ErrRange, fmt.Sprintf("คำนวณได้เฉพาะปี พ.ศ. %d ถึง %d", engine.MinYear+543, engine.MaxYear+543), false},

	{store.ErrName, "กรุณาใส่ชื่อ", false},
	{store.ErrNotFound, "ไม่พบดวงนี้ในคลัง อาจถูกลบไปแล้ว", false},
	{store.ErrDuplicate, "มีดวงที่ชื่อ เวลาเกิด และสถานที่ตรงกันอยู่ในคลังแล้ว", false},
	{store.ErrMissing, "ข้อมูลไม่ครบหรืออ่านไม่ได้", false},
	{store.ErrNoTable, "ไฟล์นี้ไม่ใช่ฐานข้อมูลของโปรแกรมเดิม", true},
	{store.ErrUnfinished, "โปรแกรมเดิมยังบันทึกข้อมูลไม่เสร็จ กรุณาเปิดแล้วปิดโปรแกรมเดิมหนึ่งครั้ง จากนั้นนำเข้าใหม่", true},
	{store.ErrLocked, "ไฟล์คลังดวงถูกโปรแกรมอื่นใช้อยู่ กรุณาปิดโปรแกรมนั้นแล้วลองใหม่", true},
	{store.ErrCorrupt, "ไฟล์คลังดวงเสียหาย เปิดไม่ได้", true},
	{store.ErrNotDamaged, "ไฟล์คลังดวงไม่ได้เสียหาย จึงไม่ต้องเริ่มใหม่", false},
	{store.ErrReadOnly, "ไฟล์คลังดวงเขียนไม่ได้ กรุณาตรวจสิทธิ์ของไฟล์และพื้นที่ในดิสก์", true},
	{store.ErrForeign, "ไฟล์คลังดวงเป็นของโปรแกรมอื่น", true},
	{store.ErrNewer, "ไฟล์คลังดวงสร้างจากโปรแกรมรุ่นใหม่กว่า กรุณาอัปเดตโปรแกรม", true},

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

	{context.Canceled, msgCanceled, false},
}

// translate turns any error into a short Thai sentence. Its second result says
// whether the error belongs in the log.
func translate(err error) (text string, unexpected bool) {
	if s, ok := errors.AsType[*subject](err); ok {
		text, unexpected = translate(s.err)
		return s.name + ": " + text, unexpected
	}
	if s, ok := errors.AsType[say](err); ok {
		return string(s), false
	}
	if e, ok := errors.AsType[*export.Error](err); ok {
		if text := e.Message(); text != "" {
			return text, true
		}
	}
	for _, k := range known {
		if errors.Is(err, k.err) {
			return k.text, k.log
		}
	}
	return msgGeneral, true
}

// thaiNotes puts the remarks of an import into Thai.
func thaiNotes(r *store.ImportResult) {
	for i := range r.Skipped {
		n := &r.Skipped[i]
		n.Reason, _ = translate(n.Err)
	}
	for i := range r.Adjusted {
		n := &r.Adjusted[i]
		repair, _ := errors.AsType[store.Repair](n.Err)
		switch repair.Kind {
		case store.RepairYear:
			n.Reason = fmt.Sprintf("ปี %d ในไฟล์เดิมนับเป็น พ.ศ. ตรงกับ ค.ศ. %d กรุณาตรวจสอบ", repair.BE, repair.CE)
		case store.RepairTimezone:
			n.Reason = "ไฟล์เดิมไม่มีเขตเวลา จึงใช้ " + repair.Timezone + " กรุณาตรวจสอบ"
		default:
			n.Reason = "มีการปรับข้อมูลเดิม กรุณาตรวจสอบ"
		}
	}
}
