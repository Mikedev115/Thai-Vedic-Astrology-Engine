# Astro แบบคำสั่ง (astro.exe)

`astro.exe` ทำทุกอย่างที่หน้าจอทำได้ จาก PowerShell, Command Prompt หรือสคริปต์ คำนวณด้วยโค้ดชุดเดียวกับ `AetoxAstro.exe` และใช้คลังดวงเดียวกัน เปิดพร้อมกันได้ ไม่ต้องมี WebView2

```powershell
astro help                 # ทุกคำสั่ง
astro help scan            # ตัวเลือกของคำสั่งหนึ่ง
```

## บอกว่าเป็นใคร

ที่ใดเขียนว่า `<ดวง>` ใส่ได้สามแบบ

| แบบ | ตัวอย่าง |
| --- | --- |
| เลขในคลัง | `3` |
| ชื่อในคลัง หรือบางส่วนของชื่อ | `สมชาย` ถ้าตรงกับหลายดวง โปรแกรมจะแสดงเลขให้เลือก |
| ข้อมูลเกิด ชื่อไม่ใส่ก็ได้ | `"สมชาย 14/5/2533 08:30 @ปัว น่าน"` |

- **วันที่** `14/5/2533` หรือ `2533-05-14` ปีเป็น พ.ศ. ใส่ `--ce` เมื่อพิมพ์ปี ค.ศ. ปีที่ต่ำกว่า 2143 นับเป็น ค.ศ. เสมอ เพราะโปรแกรมคำนวณ พ.ศ. ก่อนนั้นไม่ได้
- **สถานที่** หลัง `@` คืออำเภอ เขต หรือจังหวัดในไทย ชื่อจังหวัดหมายถึงอำเภอเมือง ถ้าชื่อซ้ำกันให้ใส่จังหวัดด้วย
- **ต่างประเทศ** ใส่พิกัดและเขตเวลา มีชื่อนำหน้าได้: `@London 51.5074,-0.1278,Europe/London` หาพิกัดด้วย `astro places London --online`

## รายงาน

```powershell
astro natal สมชาย
astro natal 3 --sections planetTable,yogas --columns D1,degrees,house
astro natal 3 --out ดวง.pdf
astro compare 3 "หญิง 25/7/2535 08:20 @เมืองเชียงใหม่" --out D:\รายงาน --format pdf
astro transit 3 --at "25/12/2569 10:00"
astro scan 3 --from 1/1/2570 --span 1y --bodies Jupiter,เสาร์,8
astro scan 3 --span 5y --out ปฏิทิน.ics
astro taksa 3
astro name "ชื่อใหม่" 3
```

| ตัวเลือก | ทำอะไร |
| --- | --- |
| `--format` | `txt` (ค่าเริ่มต้น), `md`, `json`, `pdf` หรือ `ics` (เฉพาะ `scan`) |
| `--json` | เหมือน `--format json` |
| `--out` | ไฟล์หรือโฟลเดอร์ ชนิดไฟล์ดูจากนามสกุล ถ้าเป็นโฟลเดอร์ โปรแกรมตั้งชื่อไฟล์ให้ |
| `--force` | เขียนทับไฟล์เดิม ถ้าไม่ใส่ โปรแกรมจะไม่ทับ |
| `--sections`, `--columns` | เลือกหัวข้อและคอลัมน์ JSON และ ICS มีครบเสมอ |

`scan` เริ่มวันนี้และค้นหาหนึ่งปีถ้าไม่บอก `--from`, `--to` หรือ `--span` (`30d`, `3m`, `1y`) ดาวจันทร์ไม่รวมอยู่ด้วยถ้าไม่เลือก `--bodies all` คือทุกดวง วันเวลาเป็นของเขตเวลาเกิด

## ท้องฟ้า

```powershell
astro sky                                   # ตอนนี้
astro sky --at "25/12/2569 10:00" --zone Europe/London
astro sky events --span 3m
astro sky pace --from 1/1/2570 --days 31    # ปกติ พักร มนท์ เสริด
astro sky path --step 60 --count 24         # ลองจิจูดทุกชั่วโมง
```

## คลังดวง

```powershell
astro people                                # ทั้งหมด หรือ astro people <คำค้น>
astro people show 3
astro people add "สมชาย 14/5/2533 08:30 @เมืองเชียงใหม่"
astro people edit 3 --time 08:45 --place "ปัว น่าน"
astro people delete 3                       # ถามก่อน ใส่ --yes ในสคริปต์
astro people import                         # ไฟล์ของโปรแกรมเดิมที่พบ
astro people status
astro people reset                          # เฉพาะเมื่อไฟล์คลังดวงเสียหาย
```

## อื่น ๆ

`places` ค้นหาสถานที่, `zone` เวลาต่างจาก UTC ในแต่ละยุค, `names` ชื่อไทยกับเลขที่ใช้ใน JSON, `version` เลขรุ่น

`astro update` ตรวจหารุ่นใหม่ ถามก่อน แล้วแทนที่ `astro.exe` เท่านั้น `--check` ตรวจอย่างเดียว ถ้าใช้ทั้งสองโปรแกรม ควรอัปเดตทั้งคู่ โปรแกรมไม่ใช้อินเทอร์เน็ตเอง มีเพียง `update` และ `places --online`

## ใช้ในสคริปต์

- คำตอบอยู่ใน stdout ข้อผิดพลาดและความคืบหน้าอยู่ใน stderr
- รหัสจบ: `0` สำเร็จ, `1` ทำไม่สำเร็จ, `2` พิมพ์คำสั่งผิด
- JSON ใช้ปี ค.ศ. และเวลา UTC เวลาแบบนั้น เช่น `2026-12-25T07:30:00Z` ใส่กลับใน `--at`, `--from` และ `--to` ได้ รูปแบบของรายงานอยู่ใน [export.md](export.md)
- ทุกอย่างหลัง `--` เป็นค่า ไม่ใช่ตัวเลือก

โปรแกรมเขียนเป็น UTF-8 ถ้าภาษาไทยเพี้ยนเมื่อส่งต่อด้วย `|` หรือเก็บในตัวแปร ให้สั่งบรรทัดนี้ก่อน

```powershell
[Console]::OutputEncoding = [Text.UTF8Encoding]::new()
```

```powershell
(astro people --json | ConvertFrom-Json) | ForEach-Object { astro natal $_.id --out D:\ดวง --format pdf }
```

## For developers

The code is in `app/cli*.go` and `app/main_cli.go`, in the same package as the window: `cli` calls the methods of `App`, so rules, checks and error texts cannot differ. `go build -tags cli` leaves out the window and Wails. It is a program of its own because Windows gives a program with a window no console, so a shell would not wait for it. The plain text comes from `internal/export/plain.go`, from the same document as PDF and Markdown.
