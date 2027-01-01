# Astro บน Android

Astro บน Android เป็นโปรแกรมชุดเดียวกับโปรแกรม Windows ในไฟล์ APK ไฟล์เดียว ไม่ต้องติดตั้งผ่าน Play Store หน้าจอและสูตรคำนวณชุดเดียวกันทุกอย่าง โค้ดทั้งหมดอยู่ใน APK แอปจึงทำงานได้โดยไม่ต้องต่ออินเทอร์เน็ต และใช้อินเทอร์เน็ตเฉพาะตอนกดค้นหาสถานที่ออนไลน์เท่านั้น

หน้าจอใช้งานเหมือนกับที่อธิบายไว้ใน[คู่มือการใช้งาน](guide.md) หน้านี้กล่าวถึงการติดตั้งและข้อแตกต่างบนมือถือ

## ไฟล์

| ไฟล์ | คืออะไร |
| --- | --- |
| `app/build/bin/Astro-<รุ่น>-android.apk` | ตัวติดตั้งของแอป เลขรุ่นตรงกับ `app/wails.json` |

เช่น รุ่น 2.3.0 คือ `app/build/bin/Astro-2.3.0-android.apk`

## ติดตั้ง

1. ส่งไฟล์ APK ไปที่มือถือ ทางสาย USB, Google Drive หรือบัญชีไฟล์
2. เปิดไฟล์นั้นบนมือถือ Android จะถามว่า **อนุญาตให้ติดตั้งแอปจากแหล่งนี้?** ถ้ายังไม่ได้เปิด ให้ไปที่ Settings → Apps → Special app access → Install unknown apps แล้วเปิดสวิตช์ให้แอปที่ใช้เปิดไฟล์ APK เช่น Files หรือ Chrome
3. กด**ติดตั้ง** แล้วเปิดแอป **Astro**

ถ้ามีคอมพิวเตอร์ต่อสายกับมือถือ จะใช้ adb ติดตั้งแทนก็ได้ (adb อยู่ในโปรเจกต์นี้)

```powershell
app\build\android-sdk\platform-tools\adb.exe install -r app\build\bin\Astro-2.3.0-android.apk
```

## สิ่งแรกที่ควรลอง

- **ดวงใหม่** กรอกชื่อ วันเวลาเกิด และสถานที่เกิด แล้วดูราศี ตรียางค์ และนวางค์
- **ทักษา** ทักษาเดิม ทักษาจรตามอายุ และตรวจชื่อ
- **ดาวจร** ดาวของตอนนี้เทียบกับดวงกำเนิด
- **ดวงสมพงษ์** เทียบสองดวง
- **ค้นหาเหตุการณ์** หาวันที่ดาวย้ายราศี เริ่มพักร และเลิกพักร
- **คลังดวง** บันทึกดวงแล้วปิดและเปิดแอปใหม่ ดวงยังอยู่
- **ส่งออก** ดูหัวข้อ[ส่งออกไฟล์](#ส่งออกไฟล์)ด้านล่าง

## อัปเดต

ไม่มีปุ่มอัปเดตในแอป โหลด APK รุ่นใหม่มาติดตั้งทับรุ่นเดิมได้เลย คลังดวงยังอยู่ ปุ่ม**ตรวจหารุ่นใหม่**ในแอปเป็นเพียงบอกวิธีนี้

## ข้อมูลอยู่ที่ไหน

คลังดวงเก็บใน IndexedDB ของแอป คือที่เก็บข้อมูลของ WebView ในตัวแอป ไม่ใช่ไฟล์ `charts.db` บนเครื่อง

- ถอนแอปแล้วคลังดวงหาย
- สำรองได้โดยส่งออก JSON ของแต่ละดวง
- แอปไม่ส่งชื่อ วันเกิด หรือดวงไปที่ใด เหมือนโปรแกรม Windows

## ส่งออกไฟล์

| รูปแบบ | บน Android |
| --- | --- |
| Markdown, JSON, ICS | บันทึกไว้ใน Documents แล้วกด**แชร์/เปิดไฟล์**เพื่อส่งต่อ |
| PDF | แอปเปิดหน้าพิมพ์ของ Android ให้เลือก**บันทึกเป็น PDF** (ค่าเริ่มต้นเก็บที่ Downloads) |

PDF ต้องมีบริการพิมพ์ของเครื่อง Android ส่วนใหญ่มีมาให้แล้ว

## ข้อจำกัด

| เรื่อง | รายละเอียด |
| --- | --- |
| iOS | ยังไม่มี ต้อง build บน Mac |
| นำเข้าจากโปรแกรมเดิม | ไม่มีบน Android (OldDatabases/ImportOld) |
| ค้นหาสถานที่ออนไลน์ | ใช้เน็ต |
| อัปเดตในแอป | ไม่มี ต้องโหลด APK รุ่นใหม่มาลงทับ |
| หน้าจอ | ออกแบบมาสำหรับมือถือแนวตั้งเป็นหลัก แนวนอนใช้ได้ |

## สำหรับนักพัฒนา

### สถาปัตยกรรม

หน้าจอ Svelte 5 ชุดเดิมใน `app/frontend/src` ใช้ทั้งเดสก์ท็อปและ Android ต่างกันแค่ช่องทางเรียก

| ไฟล์ | หน้าที่ |
| --- | --- |
| `app/frontend/src/lib/mobile/service.ts` | adapter แทน Wails bridge เรียกใช้การคำนวณ Go ผ่าน `globalThis.astro.call(method, argsJSON)` จาก `app/wasm` (Go → WebAssembly โค้ดอยู่ที่ `app/wasm/main.go`, `app/internal/webapi`, `app/internal/apicore`) หรือ worker (`worker.ts`: Scan, SkyEvents, SkyPath, SkyPaces) |
| `app/frontend/src/lib/mobile/store.ts` | คลังดวงใน IndexedDB |
| `app/frontend/src/lib/mobile/deliver.ts` | Capacitor plugins: Filesystem, Share, App และ plugin `AstroPrint` (Java อยู่ที่ `app/frontend/android/app/src/main/java/com/aetox/astro/PrintPlugin.java`) |

JSON ชนิดข้อมูล และข้อความ error ตรงกับ [docs/ui-contract.md](ui-contract.md)

### สคริปต์ build

| สคริปต์ | ทำอะไร |
| --- | --- |
| `app/build-wasm.ps1` | สร้าง `app/build/bin/wasm/astro.wasm` และ `wasm_exec.js` |
| `app/build-android.ps1` | ทั้งกระบวนการ: go vet/test → frontend check/test → build wasm → vite build mobile → cap sync → Gradle assembleRelease → คัดลอกเป็น `app/build/bin/Astro-<รุ่น>-android.apk` พร้อมพิมพ์ขนาดและ SHA-256 (`-SkipE2E` ข้าม e2e มือถือ) |

โปรเจกต์ Capacitor อยู่ที่ `app/frontend` (`capacitor.config.ts` appId `com.aetox.astro` และ `android/`) web bundle ออกที่ `app/build/bin/mobile` (`vite.mobile.config.ts` define `VITE_TARGET=mobile`, `VITE_APP_VERSION`)

### สิ่งที่ต้องมีตอน build

| ต้องมี | รายละเอียด |
| --- | --- |
| Go | 1.27 ขึ้นไป |
| Node.js | 22.12 ขึ้นไป |
| JDK | 17 ขึ้นไป แนะนำ 21 |
| Android SDK | อยู่ที่ `app/build/android-sdk` — `platforms\android-37.0` (compileSdk 37), `build-tools\36.0.0`, `platform-tools` (ไม่อยู่ใน git) |
| Gradle | wrapper ดาวน์โหลดเอง สคริปต์ตั้ง `GRADLE_USER_HOME` เป็น `app/build/gradle-home` |

### ลายเซ็น

คีย์อยู่ที่ `app/frontend/android/astro-release.jks` กับ `keystore.properties` ทั้งคู่ไม่อยู่ใน git ต้องสำรองไว้ ถ้าคีย์หายจะอัปเดตทับแอปเดิมไม่ได้ ต้องถอนก่อนติดตั้ง ซึ่งคลังดวงในเครื่องจะหายด้วย

สคริปต์เขียน versionName และ versionCode ใหม่จาก `app/wails.json` ทุกครั้งก่อน build โดย `versionCode = major*10000 + minor*100 + patch` (เช่น 2.3.0 → 20300)

### ความเป็นส่วนตัวและความปลอดภัย

- ขอ permission เท่าที่จำเป็น ตาม template มีเฉพาะ `INTERNET`
- ไม่มี cleartext (`usesCleartextTraffic=false`)
- `allowBackup=false` ห้ามสำรองข้อมูลผ่าน adb หรือ cloud

### เทสต์

| คำสั่ง | ทำอะไร |
| --- | --- |
| `npm run e2e:mobile` ใน `app/frontend` | รัน `app/frontend/tests/e2e-mobile.mjs` เปิดหน้าจอด้วย wasm จริงบน viewport มือถือ 390×844, 360×740 และ 844×390 กับ build ที่ `app/build/bin/mobile` |
| `go test ./...` ใน `app` | ทดสอบส่วนคำนวณ |
| vitest ใน `app/frontend` | `tests/store.test.ts`, `worker.test.ts`, `wasm.test.ts`, `back.test.ts` |

### ข้อจำกัดที่รู้

- `astro.wasm` ประมาณ 19 MB (รวม Go runtime, time/tzdata และ net/http)
- PDF ไม่ได้สร้างใน wasm ใช้การพิมพ์ HTML ผ่านหน้าพิมพ์ของ Android
- `ExportContent` คืนค่าเป็น base64
