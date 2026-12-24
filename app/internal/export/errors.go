package export

import (
	"context"
	"errors"
)

// Kind says why an export failed.
type Kind string

const (
	BadInput     Kind = "badInput"     // the report data or options are not usable
	NoEvents     Kind = "noEvents"     // a calendar needs at least one event
	TooLong      Kind = "tooLong"      // more events than a PDF can hold
	BadPath      Kind = "badPath"      // the file name is empty or not allowed
	NoFolder     Kind = "noFolder"     // the folder does not exist
	NoPermission Kind = "noPermission" // no right to write there, or a read-only file
	FileInUse    Kind = "fileInUse"    // the file is open in another program
	DiskFull     Kind = "diskFull"
	WriteFailed  Kind = "writeFailed" // any other problem with the disk
	NoBrowser    Kind = "noBrowser"   // neither Edge nor Chrome is installed
	PrintFailed  Kind = "printFailed" // the browser did not make a complete PDF
	TimedOut     Kind = "timedOut"
	Canceled     Kind = "canceled"
)

var messages = map[Kind]string{
	BadInput:     "ข้อมูลดวงไม่ครบหรือไม่ถูกต้อง จึงส่งออกไม่ได้",
	NoEvents:     "ไม่มีเหตุการณ์ในช่วงนี้ จึงไม่มีอะไรให้บันทึกลงปฏิทิน",
	TooLong:      "มีเหตุการณ์มากเกินไปสำหรับ PDF กรุณาเลือกช่วงเวลาให้สั้นลงหรือเลือกดาวน้อยลง ยังส่งออกเป็น Markdown, JSON หรือ ICS ได้",
	BadPath:      "ชื่อไฟล์นี้ใช้ไม่ได้ กรุณาตั้งชื่อใหม่",
	NoFolder:     "ไม่พบโฟลเดอร์ที่เลือก กรุณาเลือกโฟลเดอร์ใหม่",
	NoPermission: "ไม่มีสิทธิ์เขียนไฟล์นี้ หรือไฟล์เดิมเป็นแบบอ่านอย่างเดียว กรุณาบันทึกที่อื่นหรือใช้ชื่ออื่น",
	FileInUse:    "ไฟล์เดิมเปิดอยู่ในโปรแกรมอื่น กรุณาปิดแล้วลองใหม่ หรือใช้ชื่ออื่น",
	DiskFull:     "พื้นที่ในดิสก์ไม่พอ",
	WriteFailed:  "บันทึกไฟล์ไม่สำเร็จ",
	NoBrowser:    "ไม่พบ Microsoft Edge หรือ Google Chrome ในเครื่อง จึงสร้าง PDF ไม่ได้ ยังส่งออกเป็น Markdown หรือ JSON ได้",
	PrintFailed:  "สร้าง PDF ไม่สำเร็จ กรุณาลองใหม่",
	TimedOut:     "สร้าง PDF นานเกินไปจึงหยุดไว้ กรุณาลองใหม่",
	Canceled:     "ยกเลิกการส่งออกแล้ว",
}

// Error is returned by every function of this package. Error() is for the log
// and Message() for the person.
type Error struct {
	Kind Kind
	Path string // the target file, when there is one
	Err  error
}

func (e *Error) Error() string {
	s := "export: " + string(e.Kind)
	if e.Path != "" {
		s += ": " + e.Path
	}
	if e.Err != nil {
		s += ": " + e.Err.Error()
	}
	return s
}

func (e *Error) Unwrap() error { return e.Err }

// Message is the reason in plain Thai.
func (e *Error) Message() string { return messages[e.Kind] }

// KindOf returns the kind of an error from this package, or "".
func KindOf(err error) Kind {
	if e, ok := errors.AsType[*Error](err); ok {
		return e.Kind
	}
	return ""
}

func badInput(err error) error { return &Error{Kind: BadInput, Err: err} }

// stopped wraps the error of a context that ended.
func stopped(err error) error {
	if errors.Is(err, context.DeadlineExceeded) {
		return &Error{Kind: TimedOut, Err: err}
	}
	return &Error{Kind: Canceled, Err: err}
}
