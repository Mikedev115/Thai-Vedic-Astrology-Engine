//go:build !(js && wasm)

package apicore

import (
	"errors"
	"fmt"

	"aetoxastro/internal/store"
)

var storeKnown = []Known{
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
}

// NameError is the error for a name that is only spaces.
func NameError() error { return store.ErrName }

// ThaiNotes puts the remarks of an import into Thai.
func ThaiNotes(r *store.ImportResult) {
	for i := range r.Skipped {
		n := &r.Skipped[i]
		n.Reason, _ = Translate(n.Err)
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
