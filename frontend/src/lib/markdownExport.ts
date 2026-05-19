/**
 * markdownExport.ts
 * Utility functions to generate Markdown (.md) exports for
 * - Natal Chart (ดวงกำเนิด)
 * - Transit Planets (ดาวจร)
 */

// ─── Thai name maps ────────────────────────────────────────────────
const PLANET_TH: Record<string, string> = {
  Sun: "อาทิตย์", Moon: "จันทร์", Mars: "อังคาร", Mercury: "พุธ",
  Jupiter: "พฤหัสบดี", Venus: "ศุกร์", Saturn: "เสาร์", Rahu: "ราหู",
  Ketu: "เกตุ", Uranus: "มฤตยู", Neptune: "เนปจูน", Pluto: "พลูโต",
};

const PLANET_NUM: Record<string, string> = {
  Sun: "๑", Moon: "๒", Mars: "๓", Mercury: "๔",
  Jupiter: "๕", Venus: "๖", Saturn: "๗", Rahu: "๘",
  Ketu: "๙", Uranus: "๐", Neptune: "น", Pluto: "พ",
};

const SIGN_TH = [
  "เมษ", "พฤษภ", "เมถุน", "กรกฎ", "สิงห์", "กันย์",
  "ตุลย์", "พิจิก", "ธนู", "มังกร", "กุมภ์", "มีน",
];

const HOUSE_TH = [
  "ตนุ", "กดุมภะ", "สหัชชะ", "พันธุ", "ปุตตะ", "อริ",
  "ปัตนิ", "มรณะ", "ศุภะ", "กัมมะ", "ลาภะ", "วินาศ",
];

const NAKSHATRA_TH: Record<string, string> = {
  "Ashwini": "อัศวินี", "Bharani": "ภรณี", "Krittika": "กฤติกา", "Rohini": "โรหิณี",
  "Mrigashira": "มฤคศิระ", "Ardra": "อารทรา", "Punarvasu": "ปุนัพพสุ", "Pushya": "ปุษยะ",
  "Ashlesha": "อศิเลษา", "Magha": "มฆา", "Purva Phalguni": "บุพพผลคุนี", "Uttara Phalguni": "อุตตรผลคุนี",
  "Hasta": "หัสตะ", "Chitra": "จิตรา", "Swati": "สวาตี", "Vishakha": "วิสาขา",
  "Anuradha": "อนุราธา", "Jyeshtha": "เชษฐา", "Mula": "มูละ", "Purva Ashadha": "บุพพอาษาฬหะ",
  "Uttara Ashadha": "อุตตราษาฬหะ", "Shravana": "ศรวณะ", "Dhanishta": "ธนิษฐา", "Shatabhisha": "ศตภิษัช",
  "Purva Bhadrapada": "บุพพภัทรบท", "Uttara Bhadrapada": "อุตตรภัทรบท", "Revati": "เรวดี",
};

// ─── Helpers ───────────────────────────────────────────────────────
const thSign = (n: number) => SIGN_TH[(n - 1) % 12] ?? "-";
const thHouse = (n: number) => HOUSE_TH[(n - 1) % 12] ?? "-";
const thPlanet = (k: string) => PLANET_TH[k] ?? k;
const thNakshatra = (k: string) => NAKSHATRA_TH[k] ?? k;

function fmtDeg(lon: number): string {
  const degInSign = lon % 30;
  const deg = Math.floor(degInSign);
  const min = Math.floor((degInSign - deg) * 60);
  return `${deg}°${min.toString().padStart(2, "0")}'`;
}

function hr(char = "-", len = 60) {
  return char.repeat(len);
}

// ─── ExportConfig type mirror (avoid circular imports) ────────────
interface SectionConfig {
  basicInfo: boolean;
  planetTable: boolean;
  yogas: boolean;
  dasha: boolean;
}
interface ColConfig {
  degrees: boolean;
  house: boolean;
  lordship: boolean;
  d1: boolean;
  d3: boolean;
  d9: boolean;
  nakshatra: boolean;
}
interface MDConfig {
  sections: SectionConfig;
  tableColumns: ColConfig;
}

// ─── Natal Chart Markdown ─────────────────────────────────────────
export function generateNatalMarkdown(
  natal: any,
  birth: any,
  config?: MDConfig
): string {
  const sec = config?.sections;
  const col = config?.tableColumns;

  const name = natal?.name ?? birth?.name ?? "ไม่ระบุชื่อ";
  const dateStr = birth
    ? `${birth.day}/${birth.month}/${birth.year + 543} เวลา ${String(birth.hour).padStart(2, "0")}:${String(birth.minute).padStart(2, "0")} น.`
    : "-";
  const locStr = birth?.location ?? (birth ? `${birth.lat?.toFixed(4)}, ${birth.lon?.toFixed(4)}` : "-");

  const lines: string[] = [];

  lines.push(`# 🌟 ดวงกำเนิด — ${name}`);
  lines.push("");
  lines.push(`> **AETOX ASTRO ENGINE** | สร้างเมื่อ: ${new Date().toLocaleString("th-TH")}`);
  lines.push("");

  // ── Basic Info
  if (!sec || sec.basicInfo) {
    lines.push(`## ข้อมูลพื้นฐาน`);
    lines.push("");
    lines.push(`| รายการ | ข้อมูล |`);
    lines.push(`|--------|--------|`);
    lines.push(`| **ชื่อ** | ${name} |`);
    lines.push(`| **วันเกิด** | ${dateStr} |`);
    lines.push(`| **สถานที่** | ${locStr} |`);
    if (natal?.lagna) {
      lines.push(`| **ลัคนา (D1)** | ${thSign(natal.lagna.sign)} ${fmtDeg(natal.lagna.longitude)} |`);
    }
    if (natal?.d3_lagna) {
      lines.push(`| **ลัคนา (D3)** | ${thSign(natal.d3_lagna.sign)} |`);
    }
    if (natal?.d9_lagna) {
      lines.push(`| **ลัคนา (D9)** | ${thSign(natal.d9_lagna.sign)} |`);
    }

    // Inthaphas / Batchan
    if (natal?.advanced_analysis) {
      const aa = natal.advanced_analysis;
      lines.push(`| 👑 **ดาวอินทภาส (วาสนา)** | ดาว${thPlanet(aa.inthaphas?.planet)} |`);
      lines.push(`| ⭐ **ดาวบาทจันทร์ (โชคลาภ)** | ดาว${thPlanet(aa.batchan?.planet)} |`);
      if (aa.is_dual_lord) {
        lines.push(`| 💎 **สถานะพิเศษ** | ดาวดวงเดียวกันคุมทั้งสองตำแหน่ง (วาสนาสูงส่งพิเศษ) |`);
      }
    }
    lines.push("");
  }

  // ── Planet Table
  if (!sec || sec.planetTable) {
    lines.push(`## ตารางดาวสถิต`);
    lines.push("");

    // Build header
    const headers: string[] = ["ดาว (หมายเลข)"];
    if (!col || col.degrees) headers.push("องศา");
    if (!col || col.house) headers.push("ภพสถิต");
    if (!col || col.lordship) headers.push("เจ้าเรือน");
    if (!col || col.d1) headers.push("D1 ราศี");
    if (!col || col.d3) headers.push("D3 ตรียางศ์");
    if (!col || col.d9) headers.push("D9 นวางศ์");
    if (!col || col.nakshatra) headers.push("นักษัตร / บาท");

    lines.push(`| ${headers.join(" | ")} |`);
    lines.push(`| ${headers.map(() => "---").join(" | ")} |`);

    const planets = natal?.planets ?? {};
    for (const [pName, p] of Object.entries<any>(planets)) {
      const row: string[] = [];
      const num = PLANET_NUM[pName] ?? "";
      const inthLabel = natal?.advanced_analysis?.inthaphas?.planet === pName ? " 👑" : "";
      const batchLabel = natal?.advanced_analysis?.batchan?.planet === pName ? " ⭐" : "";
      row.push(`${num} ${thPlanet(pName)}${inthLabel}${batchLabel}`);

      if (!col || col.degrees) row.push(fmtDeg(p.longitude));
      if (!col || col.house) row.push(`${p.house} (${thHouse(p.house)})`);
      if (!col || col.lordship) {
        const lords = p.lordships?.map((l: any) => l.name).join(", ") ?? "-";
        row.push(lords);
      }
      if (!col || col.d1) {
        const d1Dignity = (p.dignity_list ?? []).filter((d: string) => d !== "ปกติ").join(", ") || "ปกติ";
        row.push(`${thSign(p.sign)} (${d1Dignity})`);
      }
      if (!col || col.d3) {
        const d3 = natal?.d3?.[pName];
        const d3Dig = d3 ? ((d3.dignity_list ?? []).filter((d: string) => d !== "ปกติ").join(", ") || "ปกติ") : "-";
        row.push(d3 ? `${thSign(d3.sign)} (${d3Dig})` : "-");
      }
      if (!col || col.d9) {
        const d9 = natal?.d9?.[pName];
        const d9Dig = d9 ? ((d9.dignity_list ?? []).filter((d: string) => d !== "ปกติ").join(", ") || "ปกติ") : "-";
        row.push(d9 ? `${thSign(d9.sign)} (${d9Dig})` : "-");
      }
      if (!col || col.nakshatra) {
        const nk = natal?.lunar_data?.planet_nakshatras?.[pName];
        row.push(nk ? `${thNakshatra(nk.name)} บาทที่ ${nk.pada}` : "-");
      }
      lines.push(`| ${row.join(" | ")} |`);
    }

    // Lagna row
    if (natal?.lagna) {
      const lagnaRow: string[] = ["**ลัคนา**"];
      if (!col || col.degrees) lagnaRow.push(fmtDeg(natal.lagna.longitude));
      if (!col || col.house) lagnaRow.push("1 (ตนุ)");
      if (!col || col.lordship) {
        const lord = natal?.house_lords?.[1]?.planet ? thPlanet(natal.house_lords[1].planet) : "-";
        lagnaRow.push(lord);
      }
      if (!col || col.d1) lagnaRow.push(`${thSign(natal.lagna.sign)}`);
      if (!col || col.d3) lagnaRow.push(natal?.d3_lagna ? `${thSign(natal.d3_lagna.sign)}` : "-");
      if (!col || col.d9) lagnaRow.push(natal?.d9_lagna ? `${thSign(natal.d9_lagna.sign)}` : "-");
      if (!col || col.nakshatra) {
        const nkL = natal?.lunar_data?.lagna_nakshatra;
        lagnaRow.push(nkL ? `${thNakshatra(nkL.name)} บาทที่ ${nkL.pada}` : "-");
      }
      lines.push(`| ${lagnaRow.join(" | ")} |`);
    }
    lines.push("");
    lines.push(`> **D1** = ราศีจักรหลัก | **D3** = ตรียางศ์ (ความเข้มแข็งลึก) | **D9** = นวางศ์ (ไส้ชะตา)`);
    lines.push("");
  }

  // ── Yogas
  if ((!sec || sec.yogas) && natal?.yogas?.length > 0) {
    lines.push(`## โยค และเกณฑ์ชะตาพิเศษ`);
    lines.push("");
    lines.push(`| โยค | ดาว | ประเภท | คำอธิบาย |`);
    lines.push(`|-----|-----|--------|----------|`);
    for (const y of natal.yogas) {
      const type = y.score < 0 ? "❌ จุดเสีย" : "✅ จุดเด่น";
      const planet = y.planet ? thPlanet(y.planet) : "-";
      lines.push(`| **${y.name}** | ${planet} | ${type} | ${y.description} |`);
    }
    lines.push("");
  }

  // ── Dasha
  if ((!sec || sec.dasha) && natal?.dasha_timeline) {
    lines.push(`## ลำดับมหาทศา (Vimshottari Dasha)`);
    lines.push("");
    lines.push(`| # | มหาทศา | เริ่ม | สิ้นสุด | ระยะ (ปี) | หมายเหตุ |`);
    lines.push(`|---|--------|-------|---------|-----------|---------|`);
    natal.dasha_timeline.slice(0, 9).forEach((d: any, i: number) => {
      const start = new Date(d.start).toLocaleDateString("th-TH", { year: "numeric", month: "short", day: "numeric" });
      const end = new Date(d.end).toLocaleDateString("th-TH", { year: "numeric", month: "short", day: "numeric" });
      const isMaster =
        natal.advanced_analysis?.inthaphas?.planet === d.planet ||
        natal.advanced_analysis?.batchan?.planet === d.planet;
      const note = isMaster ? "⭐ ดาวคุมชะตาทำงาน" : "";
      const num = PLANET_NUM[d.planet] ?? "";
      lines.push(`| ${i + 1} | ${num} ดาว${thPlanet(d.planet)} | ${start} | ${end} | ${d.duration} | ${note} |`);
    });
    lines.push("");
  }

  lines.push(hr());
  lines.push(`*รายงานจาก AETOX ASTRO ENGINE v1.0 | สร้างเมื่อ ${new Date().toLocaleString("th-TH")}*`);

  return lines.join("\n");
}

// ─── Transit Planets Markdown ─────────────────────────────────────
export function generateTransitMarkdown(
  transitChart: any,
  transitDate?: Date
): string {
  const lines: string[] = [];
  const dateLabel = transitDate
    ? transitDate.toLocaleString("th-TH")
    : new Date().toLocaleString("th-TH");

  lines.push(`# 🪐 ดาวจร — ตำแหน่งดาวณ วันที่ ${dateLabel}`);
  lines.push("");
  lines.push(`> **AETOX ASTRO ENGINE** | ดาวจรสำหรับการวิเคราะห์ชั่วคราว`);
  lines.push("");

  lines.push(`## ตำแหน่งดาวจร`);
  lines.push("");
  lines.push(`| ดาว | องศา | ราศี (D1) | ภพ | สถานะ |`);
  lines.push(`|-----|------|-----------|-----|-------|`);

  const planets = transitChart?.planets ?? {};
  for (const [pName, p] of Object.entries<any>(planets)) {
    const num = PLANET_NUM[pName] ?? "";
    const dignity = (p.dignity_list ?? []).filter((d: string) => d !== "ปกติ").join(", ") || "ปกติ";
    const retroMark = p.retrograde ? " ℞" : "";
    lines.push(
      `| ${num} ${thPlanet(pName)}${retroMark} | ${fmtDeg(p.longitude)} | ${thSign(p.sign)} | ${p.house} (${thHouse(p.house)}) | ${dignity} |`
    );
  }

  // Lagna
  if (transitChart?.lagna) {
    const lg = transitChart.lagna;
    lines.push(`| **ลัคนาจร** | ${fmtDeg(lg.longitude)} | ${thSign(lg.sign)} | 1 (ตนุ) | - |`);
  }

  lines.push("");

  // Nakshatra
  const nkData = transitChart?.lunar_data?.planet_nakshatras;
  if (nkData && Object.keys(nkData).length > 0) {
    lines.push(`## นักษัตรดาวจร`);
    lines.push("");
    lines.push(`| ดาว | นักษัตร | บาท |`);
    lines.push(`|-----|---------|-----|`);
    for (const [pName, nk] of Object.entries<any>(nkData)) {
      const num = PLANET_NUM[pName] ?? "";
      lines.push(`| ${num} ${thPlanet(pName)} | ${thNakshatra(nk.name)} | บาทที่ ${nk.pada} |`);
    }
    lines.push("");
  }

  // Panchang
  const panchang = transitChart?.panchang;
  if (panchang) {
    lines.push(`## ปัญจางค์ (Panchang)`);
    lines.push("");
    lines.push(`| รายการ | ข้อมูล |`);
    lines.push(`|--------|--------|`);
    if (panchang.tithi) lines.push(`| ติถิ | ${panchang.tithi} |`);
    if (panchang.vara) lines.push(`| วาระ | ${panchang.vara} |`);
    if (panchang.nakshatra) lines.push(`| นักษัตร | ${thNakshatra(panchang.nakshatra)} |`);
    if (panchang.yoga) lines.push(`| โยค | ${panchang.yoga} |`);
    if (panchang.karana) lines.push(`| กรณะ | ${panchang.karana} |`);
    lines.push("");
  }

  lines.push(hr());
  lines.push(`*รายงานดาวจรจาก AETOX ASTRO ENGINE v1.0 | สร้างเมื่อ ${new Date().toLocaleString("th-TH")}*`);

  return lines.join("\n");
}

const ASPECT_TH: Record<number, string> = {
  0: "กุม (Conjunction)",
  30: "กึ่งมิตร (Semi-sextile)",
  60: "โยค (Sextile)",
  90: "ฉาก (Square)",
  120: "ตรีโกณ (Trine)",
  150: "กึ่งศัตรู (Quincunx)",
  180: "เล็ง (Opposition)"
};

// ─── Synastry Compatibility Markdown ──────────────────────────────
export function generateSynastryMarkdown(
  compareData: any,
  config?: MDConfig
): string {
  const sec = config?.sections;
  const col = config?.tableColumns;

  const lines: string[] = [];
  const natalA = compareData?.person_a_chart;
  const natalB = compareData?.person_b_chart;
  
  const nameA = natalA?.name || compareData?.compatibility_summary?.name_a || "คนที่ 1";
  const nameB = natalB?.name || compareData?.compatibility_summary?.name_b || "คนที่ 2";
  
  lines.push(`# 🪐 รายงานดวงสมพงศ์ (Compatibility Report)`);
  lines.push("");
  lines.push(`> **AETOX ASTRO ENGINE** | เปรียบเทียบสองดวงชะตาเพื่อหาคู่ครอง/มิตรภาพ`);
  lines.push("");
  lines.push(`สร้างเมื่อ: ${new Date().toLocaleString("th-TH")}`);
  lines.push("");
  
  // ── Basic Info Comparison
  if (!sec || sec.basicInfo) {
    lines.push(`## 1. ข้อมูลพื้นฐานบุคคล`);
    lines.push("");
    lines.push(`| รายการ | 🔵 คนที่ 1 (วงใน): ${nameA} | 💗 คนที่ 2 (วงนอก): ${nameB} |`);
    lines.push(`|--------|----------------------------|----------------------------|`);
    lines.push(`| **ชื่อ** | ${nameA} | ${nameB} |`);
    if (natalA?.lagna && natalB?.lagna) {
      lines.push(`| **ลัคนา (D1)** | ${thSign(natalA.lagna.sign)} ${fmtDeg(natalA.lagna.longitude)} | ${thSign(natalB.lagna.sign)} ${fmtDeg(natalB.lagna.longitude)} |`);
    }
    if (natalA?.advanced_analysis && natalB?.advanced_analysis) {
      lines.push(`| 👑 **ดาวอินทภาส (วาสนา)** | ดาว${thPlanet(natalA.advanced_analysis.inthaphas?.planet)} | ดาว${thPlanet(natalB.advanced_analysis.inthaphas?.planet)} |`);
      lines.push(`| ⭐ **ดาวบาทจันทร์ (โชคลาภ)** | ดาว${thPlanet(natalA.advanced_analysis.batchan?.planet)} | ดาว${thPlanet(natalB.advanced_analysis.batchan?.planet)} |`);
    }
    lines.push("");
  }
  
  // ── Planets Comparison Table
  if (!sec || sec.planetTable) {
    lines.push(`## 2. ตารางเปรียบเทียบองศาดาวคู่ (Planets Comparison)`);
    lines.push("");
    lines.push(`| ดาว | รายการ | 🔵 คนที่ 1: ${nameA} | 💗 คนที่ 2: ${nameB} |`);
    lines.push(`|-----|--------|---------------------|---------------------|`);
    
    const planetsA = natalA?.planets ?? {};
    const planetsB = natalB?.planets ?? {};
    
    const order = ["Lagna", "Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Rahu", "Ketu", "Uranus", "Neptune", "Pluto"];
    const allKeys = order.filter(k => planetsA[k] || planetsB[k] || (k === "Lagna" && (natalA?.lagna || natalB?.lagna)));
    
    for (const k of allKeys) {
      const rowsForPlanet: { label: string; valA: string; valB: string }[] = [];
      
      if (k === "Lagna") {
        if (!col || col.degrees) {
          rowsForPlanet.push({
            label: "องศา",
            valA: natalA?.lagna ? fmtDeg(natalA.lagna.longitude) : "-",
            valB: natalB?.lagna ? fmtDeg(natalB.lagna.longitude) : "-",
          });
        }
        if (!col || col.house) {
          rowsForPlanet.push({
            label: "ภพสถิต",
            valA: natalA?.lagna ? "ภพ 1 (ตนุ)" : "-",
            valB: natalB?.lagna ? "ภพ 1 (ตนุ)" : "-",
          });
        }
        if (!col || col.lordship) {
          const lordA = natalA?.house_lords?.[1]?.planet ? thPlanet(natalA.house_lords[1].planet) : "-";
          const lordB = natalB?.house_lords?.[1]?.planet ? thPlanet(natalB.house_lords[1].planet) : "-";
          rowsForPlanet.push({
            label: "ตนุลัคน์",
            valA: lordA,
            valB: lordB,
          });
        }
        if (!col || col.d1) {
          rowsForPlanet.push({
            label: "D1 ราศีจักร",
            valA: natalA?.lagna ? thSign(natalA.lagna.sign) : "-",
            valB: natalB?.lagna ? thSign(natalB.lagna.sign) : "-",
          });
        }
        if (!col || col.d3) {
          rowsForPlanet.push({
            label: "D3 ตรียางศ์",
            valA: natalA?.d3_lagna ? thSign(natalA.d3_lagna.sign) : "-",
            valB: natalB?.d3_lagna ? thSign(natalB.d3_lagna.sign) : "-",
          });
        }
        if (!col || col.d9) {
          rowsForPlanet.push({
            label: "D9 นวางศ์",
            valA: natalA?.d9_lagna ? thSign(natalA.d9_lagna.sign) : "-",
            valB: natalB?.d9_lagna ? thSign(natalB.d9_lagna.sign) : "-",
          });
        }
        if (!col || col.nakshatra) {
          const nkA = natalA?.lunar_data?.lagna_nakshatra;
          const nkB = natalB?.lunar_data?.lagna_nakshatra;
          rowsForPlanet.push({
            label: "นักษัตร",
            valA: nkA ? `${thNakshatra(nkA.name)} บาทที่ ${nkA.pada}` : "-",
            valB: nkB ? `${thNakshatra(nkB.name)} บาทที่ ${nkB.pada}` : "-",
          });
        }
      } else {
        const pA = planetsA[k];
        const pB = planetsB[k];
        
        if (!col || col.degrees) {
          rowsForPlanet.push({
            label: "องศา",
            valA: pA ? fmtDeg(pA.longitude) : "-",
            valB: pB ? fmtDeg(pB.longitude) : "-",
          });
        }
        if (!col || col.house) {
          rowsForPlanet.push({
            label: "ภพสถิต",
            valA: pA ? `ภพ ${pA.house} (${thHouse(pA.house)})` : "-",
            valB: pB ? `ภพ ${pB.house} (${thHouse(pB.house)})` : "-",
          });
        }
        if (!col || col.lordship) {
          rowsForPlanet.push({
            label: "เจ้าเรือน",
            valA: pA?.lordships?.map((l: any) => l.name).join(", ") || "-",
            valB: pB?.lordships?.map((l: any) => l.name).join(", ") || "-",
          });
        }
        if (!col || col.d1) {
          const digA = pA ? ((pA.dignity_list ?? []).filter((d: string) => d !== "ปกติ").join(", ") || "ปกติ") : "-";
          const digB = pB ? ((pB.dignity_list ?? []).filter((d: string) => d !== "ปกติ").join(", ") || "ปกติ") : "-";
          rowsForPlanet.push({
            label: "D1 ราศีจักร",
            valA: pA ? `${thSign(pA.sign)} (${digA})` : "-",
            valB: pB ? `${thSign(pB.sign)} (${digB})` : "-",
          });
        }
        if (!col || col.d3) {
          const d3A = natalA?.d3?.[k];
          const d3B = natalB?.d3?.[k];
          const digA = d3A ? ((d3A.dignity_list ?? []).filter((d: string) => d !== "ปกติ").join(", ") || "ปกติ") : "-";
          const digB = d3B ? ((d3B.dignity_list ?? []).filter((d: string) => d !== "ปกติ").join(", ") || "ปกติ") : "-";
          rowsForPlanet.push({
            label: "D3 ตรียางศ์",
            valA: d3A ? `${thSign(d3A.sign)} (${digA})` : "-",
            valB: d3B ? `${thSign(d3B.sign)} (${digB})` : "-",
          });
        }
        if (!col || col.d9) {
          const d9A = natalA?.d9?.[k];
          const d9B = natalB?.d9?.[k];
          const digA = d9A ? ((d9A.dignity_list ?? []).filter((d: string) => d !== "ปกติ").join(", ") || "ปกติ") : "-";
          const digB = d9B ? ((d9B.dignity_list ?? []).filter((d: string) => d !== "ปกติ").join(", ") || "ปกติ") : "-";
          rowsForPlanet.push({
            label: "D9 นวางศ์",
            valA: d9A ? `${thSign(d9A.sign)} (${digA})` : "-",
            valB: d9B ? `${thSign(d9B.sign)} (${digB})` : "-",
          });
        }
        if (!col || col.nakshatra) {
          const nkA = natalA?.lunar_data?.planet_nakshatras?.[k];
          const nkB = natalB?.lunar_data?.planet_nakshatras?.[k];
          rowsForPlanet.push({
            label: "นักษัตร",
            valA: nkA ? `${thNakshatra(nkA.name)} บาทที่ ${nkA.pada}` : "-",
            valB: nkB ? `${thNakshatra(nkB.name)} บาทที่ ${nkB.pada}` : "-",
          });
        }
      }
      
      const pName = k === "Lagna" ? "ลัคนา" : thPlanet(k);
      const symbol = k === "Lagna" ? "ลั" : (PLANET_NUM[k] ?? "");
      
      rowsForPlanet.forEach((r, idx) => {
        const showPlanetName = idx === 0 ? `**${symbol} ${pName}**` : "";
        lines.push(`| ${showPlanetName} | ${r.label} | ${r.valA} | ${r.valB} |`);
      });
    }
    lines.push("");
  }
  
  // ── Inter-Chart Aspects
  if (!sec || sec.yogas) {
    lines.push(`## 3. มุมสัมพันธ์ข้ามดวงชะตา (Inter-Chart Aspects)`);
    lines.push("");
    lines.push(`| คนที่ 1: ${nameA} | ชนิดมุมสัมพันธ์ | คนที่ 2: ${nameB} | ระยะเอื้อมองศาจริง |`);
    lines.push(`|-------------------|----------------|-------------------|-------------------|`);
    
    const aspects = compareData?.synastry_aspects ?? [];
    if (aspects.length > 0) {
      for (const a of aspects) {
        const p1Str = PLANET_NUM[a.p1] ? `${PLANET_NUM[a.p1]} ดาว${thPlanet(a.p1)}` : a.p1;
        const p2Str = PLANET_NUM[a.p2] ? `${PLANET_NUM[a.p2]} ดาว${thPlanet(a.p2)}` : a.p2;
        const aspectName = ASPECT_TH[a.angle] || `${a.angle}°`;
        lines.push(`| ${p1Str} | **${aspectName}** | ${p2Str} | ${a.actual_diff.toFixed(1)}° |`);
      }
    } else {
      lines.push(`| - | ไม่พบการทำมุมที่เด่นชัดระหว่างกัน | - | - |`);
    }
    lines.push("");
  }

  // ── Dasha Period (Person A)
  if ((!sec || sec.dasha) && natalA?.dasha_timeline) {
    lines.push(`## 4. ลำดับมหาทศาของคนที่ 1 (🔵 ${nameA})`);
    lines.push("");
    lines.push(`| # | มหาทศา | เริ่ม | สิ้นสุด | ระยะ (ปี) |`);
    lines.push(`|---|--------|-------|---------|-----------|`);
    natalA.dasha_timeline.slice(0, 9).forEach((d: any, i: number) => {
      const start = new Date(d.start).toLocaleDateString("th-TH", { year: "numeric", month: "short", day: "numeric" });
      const end = new Date(d.end).toLocaleDateString("th-TH", { year: "numeric", month: "short", day: "numeric" });
      const num = PLANET_NUM[d.planet] ?? "";
      lines.push(`| ${i + 1} | ${num} ดาว${thPlanet(d.planet)} | ${start} | ${end} | ${d.duration} |`);
    });
    lines.push("");
  }

  // ── Dasha Period (Person B)
  if ((!sec || sec.dasha) && natalB?.dasha_timeline) {
    lines.push(`## 5. ลำดับมหาทศาของคนที่ 2 (💗 ${nameB})`);
    lines.push("");
    lines.push(`| # | มหาทศา | เริ่ม | สิ้นสุด | ระยะ (ปี) |`);
    lines.push(`|---|--------|-------|---------|-----------|`);
    natalB.dasha_timeline.slice(0, 9).forEach((d: any, i: number) => {
      const start = new Date(d.start).toLocaleDateString("th-TH", { year: "numeric", month: "short", day: "numeric" });
      const end = new Date(d.end).toLocaleDateString("th-TH", { year: "numeric", month: "short", day: "numeric" });
      const num = PLANET_NUM[d.planet] ?? "";
      lines.push(`| ${i + 1} | ${num} ดาว${thPlanet(d.planet)} | ${start} | ${end} | ${d.duration} |`);
    });
    lines.push("");
  }
  
  lines.push(hr());
  lines.push(`*รายงานดวงสมพงศ์จาก AETOX ASTRO ENGINE v1.0 | สร้างเมื่อ ${new Date().toLocaleString("th-TH")}*`);
  
  return lines.join("\n");
}

// ─── Download helper ──────────────────────────────────────────────
export function downloadMarkdown(content: string, filename: string) {
  const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(".md") ? filename : `${filename}.md`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
