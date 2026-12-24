# Astro

โปรแกรมโหราศาสตร์ไทยสำหรับ Windows คำนวณดาวตามคัมภีร์สุริยยาตร์ เป็นไฟล์ `.exe` ไฟล์เดียว ไม่ต้องติดตั้ง หน้าจอเป็นภาษาไทยทั้งหมด

[ดาวน์โหลด](https://github.com/Mikedev115/Thai-Vedic-Astrology-Engine/releases/latest) · [คู่มือการใช้งาน](docs/guide.md) · [วิธีคำนวณ](docs/calculation.md) · [English](#english)

![หน้าดวงกำเนิด จักรและตำแหน่งดาว](docs/images/natal.png)

![หน้าดาวจร ดาวของตอนนี้และแถบเวลา](docs/images/sky.png)

![เลือกวันเกิดและสถานที่เกิดโดยไม่ต้องพิมพ์](docs/images/sheet.png)

![ทักษาในหน้าดวงกำเนิด โหมดมืด](docs/images/taksa.png)

คนในภาพเป็นคนสมมติ

## ทำอะไรได้

- **ดาวจร** เห็นดาวของตอนนี้ทันที ลากแถบเวลาแล้วดาวเลื่อนตาม เทียบกับดวงกำเนิดได้ และค้นหาวันที่ดาวย้ายราศี เริ่มพักร และเลิกพักร
- **ดวงกำเนิด** ราศีจักร ตรียางค์จักร นวางค์จักร ตำแหน่งดาว นักษัตร ฤกษ์ เรือน มาตรฐานดาว ตนุเศษ มุมสัมพันธ์ โยค และมหาทศา
- **ดวงสมพงษ์** เทียบสองดวงตามเกณฑ์ไทย ทั้งราศีจักรและนวางค์จักร และมุมระหว่างดาวของสองคน
- **ทักษา** ทักษาเดิม ทักษาจรตามอายุ ทักษาเสวยอายุ และตรวจอักษรในชื่อ
- **สถานที่เกิด** เลือกภาค จังหวัด และอำเภอ หรือกดบนแผนที่ โดยไม่ต้องพิมพ์
- **คลังดวง** บันทึก ค้นหา แก้ไข ลบ และนำเข้ารายชื่อจากโปรแกรมเดิม
- **ส่งออก** PDF, Markdown และ JSON ส่วนผลการค้นหาดาวจรส่งออกเป็นไฟล์ปฏิทิน (ICS) ได้ด้วย
- **แบบคำสั่ง** `astro.exe` ทำทุกอย่างข้างต้นจาก PowerShell หรือสคริปต์ ตอบเป็นข้อความหรือ JSON ดู [docs/cli.md](docs/cli.md)
- โหมดสว่างและโหมดมืด ย่อและขยายหน้าจอได้ตั้งแต่ 70% ถึง 200%

## ดาวน์โหลดและเปิดครั้งแรก

1. เปิด[หน้า Releases](https://github.com/Mikedev115/Thai-Vedic-Astrology-Engine/releases/latest) แล้วดาวน์โหลด `AetoxAstro.exe`
2. วางไฟล์ไว้ในโฟลเดอร์ที่คุณเขียนไฟล์ได้ เช่น โฟลเดอร์ใน Documents ถ้าวางใน Program Files โปรแกรมจะอัปเดตตัวเองไม่ได้
3. ดับเบิลคลิกเพื่อเปิด

**Windows อาจเตือน** ไฟล์นี้ไม่ได้ลงลายเซ็นดิจิทัล (code signing) Windows SmartScreen จึงอาจขึ้นหน้าต่างเตือนตอนเปิดครั้งแรก ถ้าดาวน์โหลดจากหน้า Releases ข้างต้นและต้องการเปิด ให้กด More info (ข้อมูลเพิ่มเติม) แล้วกด Run anyway ก่อนเปิดจะตรวจไฟล์ก็ได้ โดยเทียบค่า SHA-256 กับค่าที่ GitHub แสดงข้างไฟล์ในหน้า Releases

```powershell
Get-FileHash .\AetoxAstro.exe -Algorithm SHA256
```

**สิ่งที่ต้องมี**

| สิ่งที่ต้องมี | ใช้ทำอะไร |
| --- | --- |
| Windows 10 ขึ้นไป แบบ 64 บิต (x64) | เปิดโปรแกรม |
| Microsoft WebView2 | แสดงหน้าจอ Windows 11 มีมาให้แล้ว ถ้าไม่มี โปรแกรมจะถามก่อนดาวน์โหลดจาก Microsoft |
| Microsoft Edge หรือ Google Chrome | สร้าง PDF เท่านั้น ถ้าไม่มี ยังส่งออกแบบอื่นได้ |

## อัปเดต

โปรแกรมตรวจหารุ่นใหม่เองตอนเปิด ไม่เกินหนึ่งครั้งใน 24 ชั่วโมง กดเลขรุ่นมุมซ้ายล่างเพื่อตรวจเองได้ โปรแกรมดาวน์โหลดรุ่นใหม่เมื่อคุณกด**อัปเดต**เท่านั้น จากนั้นตรวจค่า SHA-256 แทนที่ไฟล์เดิม แล้วเปิดใหม่ ถ้าเขียนไฟล์ในโฟลเดอร์ของโปรแกรมไม่ได้ โปรแกรมจะให้เปิดหน้าดาวน์โหลดแทน รายละเอียดอยู่ใน [docs/updating.md](docs/updating.md)

## ข้อมูลของคุณอยู่ที่ไหน

ดวงที่บันทึกอยู่ในไฟล์ `charts.db` ในโฟลเดอร์ `%APPDATA%\Aetox Astro` บนเครื่องของคุณ โปรแกรมไม่ส่งชื่อ วันเกิด หรือดวงไปที่ใด และบันทึกเมื่อคุณกดบันทึกหรือนำเข้าเท่านั้น ไฟล์นี้ไม่ได้เข้ารหัส

โปรแกรมใช้อินเทอร์เน็ตเฉพาะเรื่องต่อไปนี้

| เมื่อไร | ติดต่อกับ | ส่งอะไร |
| --- | --- | --- |
| กดค้นหาสถานที่ทางอินเทอร์เน็ต | OpenStreetMap (Nominatim) | คำที่พิมพ์ในช่องสถานที่ |
| ตรวจหารุ่นใหม่ ตอนเปิดโปรแกรมหรือเมื่อกดตรวจ | GitHub | เลขรุ่นของโปรแกรม |
| กดอัปเดต | GitHub | เลขรุ่นของโปรแกรม แล้วดาวน์โหลดไฟล์รุ่นใหม่ |
| เครื่องไม่มี WebView2 และคุณกด OK | Microsoft | ดาวน์โหลดตัวติดตั้ง WebView2 |

ชื่ออำเภอและเขตในไทยค้นหาได้โดยไม่ใช้อินเทอร์เน็ต การคำนวณและการส่งออกก็ไม่ใช้

## คำนวณอย่างไร

- **ดาว** ใช้สุริยยาตร์อย่างเดียว รวมมฤตยูและเกตุไทย ส่วนเนปจูน พลูโต และทศมลัคนาคำนวณตามดาราศาสตร์ เพราะสุริยยาตร์ไม่มีสูตร
- **ลัคนา** ใช้อายนางศะลาหิรีอย่างเดียว
- **เรือน** นับหนึ่งราศีเป็นหนึ่งเรือน (whole sign) จากราศีที่ลัคนาอยู่
- ปรับค่าหรือเลือกวิธีอื่นไม่ได้ ข้อมูลเกิดเดียวกันจึงได้ผลเดียวกันทุกเครื่อง
- รับปี พ.ศ. 2143 ถึง 2943

ลัคนาอาจต่างจาก MyHora หรือโปรแกรมอื่นที่คำนวณลัคนาด้วยวิธีอื่น ถ้าลัคนาอยู่ใกล้รอยต่อราศี ความต่างเล็กน้อยก็ทำให้เรือนเปลี่ยนทั้งดวงได้

ตำแหน่งดาวแบบสุริยยาตร์ไม่ตรงกับท้องฟ้าจริงเสมอไป เป็นผลจากค่าคงที่ของคัมภีร์ ตัวเลขเปรียบเทียบ แหล่งอ้างอิง และจุดที่ตำราไม่ตรงกันอยู่ใน [docs/calculation.md](docs/calculation.md)

## สร้างจากซอร์สโค้ด

ต้องมี Go 1.27 ขึ้นไป, Node.js 22.12 ขึ้นไป, Microsoft Edge สำหรับการทดสอบ และ Wails CLI รุ่นเดียวกับใน `app/go.mod`

```powershell
go install github.com/wailsapp/wails/v2/cmd/wails@v2.17.1
powershell -ExecutionPolicy Bypass -File app\build.ps1
```

สคริปต์ตรวจโค้ด รันการทดสอบทั้งหมด สร้าง `AetoxAstro.exe` และ `astro.exe` (แบบคำสั่ง) ใน `app\build\bin` แล้วแสดงที่อยู่ ขนาด และค่า SHA-256 ของไฟล์

ระหว่างพัฒนา:

| คำสั่ง | ทำอะไร |
| --- | --- |
| `wails dev` ใน `app` | เปิดโปรแกรมแบบพัฒนา |
| `npm run dev` ใน `app/frontend` | เปิดเฉพาะหน้าจอในเบราว์เซอร์ ใช้ข้อมูลของคนสมมติ |
| `go build -tags cli -o build\bin\astro.exe .` ใน `app` | สร้างเฉพาะแบบคำสั่ง |
| `go test ./...` ใน `app` | ทดสอบส่วนคำนวณ คลังดวง และการส่งออก |
| `npm run check`, `npm test`, `npm run e2e` ใน `app/frontend` | ตรวจและทดสอบหน้าจอ |

## โครงสร้างโปรเจกต์

| ที่อยู่ | มีอะไร |
| --- | --- |
| `app/` | โปรแกรมปัจจุบัน เขียนด้วย Go, Wails v2 และ Svelte 5 |
| `app/internal/engine` | ตำแหน่งดาวและลัคนา |
| `app/internal/chart`, `taksa`, `scan` | กฎของดวง ทักษา และการค้นหาดาวจร |
| `app/internal/store`, `places`, `export`, `update` | คลังดวง รายชื่อสถานที่ การส่งออก และการอัปเดต |
| `app/frontend/` | หน้าจอ |
| `docs/` | เอกสาร |

เอกสารสำหรับนักพัฒนา: [ROADMAP](docs/ROADMAP.md), [ui-contract](docs/ui-contract.md), [export](docs/export.md)

## ข้อมูลและฟอนต์จากที่อื่น

- พิกัดอำเภอและเขต: [GeoNames](https://www.geonames.org/) (CC BY 4.0) รายละเอียดใน [docs/places.md](docs/places.md)
- ผลการค้นหาสถานที่ทางอินเทอร์เน็ต: © OpenStreetMap contributors
- ฟอนต์ Inter และ Noto Sans Thai (SIL Open Font License 1.1)

## สิทธิ์การใช้งาน

โปรเจกต์นี้เป็นกรรมสิทธิ์ (proprietary) ส่วนประกอบจากผู้อื่นเป็นไปตามสัญญาอนุญาตของส่วนนั้น

---

## English

Astro is a Thai astrology program for Windows: one `.exe`, no installer. The interface is in Thai only.

- **Features:** natal chart (D1, D3, D9), compatibility of two charts, transits with a search for sign changes and retrograde stations, Taksa, and a library of saved charts. Export to PDF, Markdown and JSON, and to ICS for the transit search.
- **Command line:** `astro.exe` does all of this from a shell or a script, as text or JSON. See [docs/cli.md](docs/cli.md).
- **Download:** `AetoxAstro.exe` from [Releases](https://github.com/Mikedev115/Thai-Vedic-Astrology-Engine/releases/latest). The file is not code-signed, so Windows SmartScreen may warn at the first start.
- **Needs:** 64-bit Windows 10 or later with Microsoft WebView2 (part of Windows 11). PDF export needs Microsoft Edge or Google Chrome.
- **Updates:** the program checks GitHub at start, at most once in 24 hours. It downloads a new version only when you ask, and checks its SHA-256 before replacing itself. See [docs/updating.md](docs/updating.md).
- **Privacy:** saved charts stay in `%APPDATA%\Aetox Astro`, not encrypted. Names and birth data are never sent. The internet is used for the online place search (sends the text you typed, only when you ask), for updates (sends the program version), and to get WebView2 when it is missing and you agree.
- **Calculation:** planets by the Suriyayat rules, Neptune, Pluto and the tenth lagna by astronomy (Lahiri), ascendant with the Lahiri ayanamsa only, whole sign houses. None of this can be changed. The ascendant can differ from MyHora. See [docs/calculation.md](docs/calculation.md).
- **Build:** Go 1.27+, Node.js 22.12+ and Wails CLI v2.17.1, then `powershell -ExecutionPolicy Bypass -File app\build.ps1`.
- **License:** proprietary. Third-party parts keep their own licenses.
