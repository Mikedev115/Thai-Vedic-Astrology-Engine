"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Download, 
  ExternalLink, 
  Cpu, 
  Orbit, 
  Users, 
  Clock, 
  ShieldAlert, 
  CheckCircle2, 
  ArrowRight,
  Info,
  ChevronDown,
  Monitor
} from "lucide-react";

export default function DownloadPage() {
  const [activeTab, setActiveTab] = useState<"smartscreen" | "install" | "run">("smartscreen");
  const [hoveredCard, setHoveredCard] = useState<number | null>(null);

  // GitHub Release Link
  const RELEASE_URL = "https://github.com/Mike0165115321/Thai-Vedic-Astrology-Engine/releases";
  // Direct latest installer URL (if they upload with standard naming)
  const DIRECT_DOWNLOAD_URL = "https://github.com/Mike0165115321/Thai-Vedic-Astrology-Engine/releases/latest/download/Aetox.Astro.Setup.1.0.0.exe";

  const features = [
    {
      icon: <Cpu className="w-8 h-8 text-[#E2B755]" />,
      title: "Astronomical Precision",
      description: "คำนวณตำแหน่งดวงดาวแม่นยำสูงด้วยระบบ Swiss Ephemeris ตามหลักดาราศาสตร์สากล (Layer 1A)"
    },
    {
      icon: <Orbit className="w-8 h-8 text-[#B07AE6]" />,
      title: "Thai-Vedic divisional Charts",
      description: "ระบบจำลองวงล้อราศีจักร พร้อมระบบตรียางค์ (D3) และนวางค์ (D9) สมบูรณ์แบบด้วยกฏเกณฑ์มาตรฐาน"
    },
    {
      icon: <Users className="w-8 h-8 text-[#3AB8FF]" />,
      title: "Advanced Synastry",
      description: "วิเคราะห์ดวงสมพงษ์แบบ Stacked Triple-Layer แสดงผลลัคนา ทางเดินชีวิต และทศาเปรียบเทียบซ้อนกันแบบไม่มีทับซ้อน"
    },
    {
      icon: <Clock className="w-8 h-8 text-[#5DFEAA]" />,
      title: "Dynamic Transit Scrubber",
      description: "ย้อนดูและคาดการณ์ตำแหน่งดาวโคจรผ่านดวงกำเนิดด้วย Age Scrubber อินเตอร์แอคทีฟ (0-120 ปี)"
    }
  ];

  return (
    <div className="min-h-screen bg-[#11131c] text-[#f1f3f7] relative overflow-hidden font-sans select-none selection:bg-[#E2B755]/30 selection:text-[#E2B755]">
      
      {/* Decorative Cosmic Backdrops */}
      <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] rounded-full bg-[#E2B755]/5 blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[50%] rounded-full bg-[#B07AE6]/8 blur-[150px] pointer-events-none" />
      <div className="absolute top-[30%] left-[40%] w-[30%] h-[30%] rounded-full bg-[#3AB8FF]/5 blur-[100px] pointer-events-none" />

      {/* Star Field Effect */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.02)_1px,transparent_1px)] bg-[size:24px_24px] pointer-events-none" />

      {/* Top Header Navigation */}
      <header className="border-b border-[#30344b]/40 backdrop-blur-md sticky top-0 z-50 bg-[#11131c]/70 transition-all duration-300">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#E2B755] to-[#B07AE6] flex items-center justify-center shadow-[0_0_15px_rgba(226,183,85,0.3)]">
              <Orbit className="w-5 h-5 text-[#11131c]" />
            </div>
            <span className="font-bold tracking-wide text-lg bg-gradient-to-r from-[#E2B755] via-[#f1f3f7] to-[#B07AE6] bg-clip-text text-transparent">
              AETOX ASTRO
            </span>
          </div>
          
          <a 
            href="https://github.com/Mike0165115321/Thai-Vedic-Astrology-Engine"
            target="_blank"
            rel="noopener noreferrer" 
            className="flex items-center gap-1.5 text-xs text-[#a0a5c0] hover:text-[#E2B755] transition-all bg-[#1b1e2e]/50 hover:bg-[#1b1e2e] border border-[#30344b]/60 px-3.5 py-1.5 rounded-lg"
          >
            <span>GitHub Repository</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </header>

      {/* Hero Section */}
      <section className="max-w-6xl mx-auto px-6 pt-16 pb-20 text-center relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: "easeOut" }}
          className="space-y-6"
        >
          <div className="inline-flex items-center gap-2 bg-[#E2B755]/10 border border-[#E2B755]/30 text-[#E2B755] text-xs font-semibold px-4 py-1.5 rounded-full shadow-[0_0_15px_rgba(226,183,85,0.1)]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#E2B755] animate-pulse" />
            Desktop Client v1.0.0 is Now Available
          </div>

          <h1 className="text-4xl md:text-6xl font-extrabold tracking-tight leading-tight max-w-4xl mx-auto">
            สัมผัสประสบการณ์โหราศาสตร์ไทย-เวท
            <br />
            <span className="bg-gradient-to-r from-[#E2B755] via-[#ffffff] to-[#B07AE6] bg-clip-text text-transparent">
              ที่รวดเร็ว ลื่นไหล และทรงพลังที่สุด
            </span>
          </h1>

          <p className="text-[#a0a5c0] text-base md:text-lg max-w-2xl mx-auto leading-relaxed font-light">
            ดาวน์โหลดแอปพลิเคชันระบบคำนวณดาราศาสตร์และตำแหน่งดวงดาวมาตรฐานวิชาการสากลสำหรับ Windows ติดตั้งใช้งานง่ายในเครื่องของคุณ ไม่ต้องเชื่อมต่ออินเทอร์เน็ตในการประมวลผลตำแหน่งดาว
          </p>

          {/* Action Buttons */}
          <div className="pt-6 flex flex-col sm:flex-row items-center justify-center gap-4">
            <motion.a
              whileHover={{ scale: 1.03, boxShadow: "0 0 30px rgba(226, 183, 85, 0.4)" }}
              whileTap={{ scale: 0.98 }}
              href={DIRECT_DOWNLOAD_URL}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-3 bg-[#E2B755] text-[#11131c] font-bold px-8 py-4 rounded-xl shadow-[0_4px_20px_rgba(226,183,85,0.25)] transition-all cursor-pointer text-base"
            >
              <Download className="w-5 h-5 stroke-[2.5]" />
              ดาวน์โหลดตัวติดตั้งสำหรับ Windows
            </motion.a>

            <motion.a
              whileHover={{ scale: 1.03, backgroundColor: "rgba(48, 52, 75, 0.5)" }}
              whileTap={{ scale: 0.98 }}
              href={RELEASE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 border border-[#30344b] bg-[#1b1e2e]/40 hover:bg-[#1b1e2e] text-[#f1f3f7] font-semibold px-6 py-4 rounded-xl transition-all"
            >
              <span>ดูประวัติเวอร์ชันบน GitHub</span>
              <ExternalLink className="w-4 h-4 text-[#a0a5c0]" />
            </motion.a>
          </div>

          {/* Spec details */}
          <div className="pt-4 flex items-center justify-center gap-6 text-xs text-[#7e84a3] font-light">
            <span className="flex items-center gap-1.5">
              <Monitor className="w-3.5 h-3.5" />
              Windows 10 / 11 (64-bit)
            </span>
            <span className="w-1.5 h-1.5 rounded-full bg-[#30344b]" />
            <span>ขนาดไฟล์ ~95 MB</span>
            <span className="w-1.5 h-1.5 rounded-full bg-[#30344b]" />
            <span>ไม่จำเป็นต้องใช้ GPU แรง</span>
          </div>
        </motion.div>
      </section>

      {/* Premium Features Grid */}
      <section className="max-w-6xl mx-auto px-6 py-16 border-t border-[#30344b]/20 relative z-10">
        <div className="text-center mb-12 space-y-3">
          <h2 className="text-2xl md:text-3xl font-bold tracking-tight">ขีดความสามารถที่เพิ่มขึ้นในรูปแบบ Desktop App</h2>
          <p className="text-[#a0a5c0] max-w-xl mx-auto text-sm">การผสมผสานความเสถียรของโปรแกรมเดสก์ท็อปเข้ากับความยืดหยุ่นของ React และ Next.js ในการแสดงผล</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {features.map((feat, idx) => (
            <motion.div
              key={idx}
              className="bg-[#1b1e2e]/30 border border-[#30344b]/30 rounded-2xl p-6 backdrop-blur-sm relative overflow-hidden transition-all duration-300"
              style={{
                boxShadow: hoveredCard === idx ? "0 10px 30px rgba(0,0,0,0.4), inset 0 0 1px 1px rgba(255,255,255,0.05)" : "0 4px 20px rgba(0,0,0,0.15)"
              }}
              onMouseEnter={() => setHoveredCard(idx)}
              onMouseLeave={() => setHoveredCard(null)}
              whileHover={{ y: -4 }}
            >
              <div className="flex gap-4 items-start">
                <div className="p-3 bg-[#11131c] rounded-xl border border-[#30344b]/50 shadow-inner">
                  {feat.icon}
                </div>
                <div className="space-y-1.5">
                  <h3 className="font-semibold text-lg text-[#f1f3f7] flex items-center gap-2">
                    {feat.title}
                  </h3>
                  <p className="text-[#a0a5c0] text-sm leading-relaxed font-light">
                    {feat.description}
                  </p>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Installation and SmartScreen Help Section */}
      <section className="max-w-4xl mx-auto px-6 py-16 border-t border-[#30344b]/20 relative z-10">
        <div className="bg-[#1b1e2e]/40 border border-[#30344b]/40 rounded-3xl p-8 backdrop-blur-md shadow-2xl relative overflow-hidden">
          
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 pb-6 border-b border-[#30344b]/50">
            <div className="space-y-1.5">
              <h2 className="text-xl md:text-2xl font-bold flex items-center gap-2 text-[#E2B755]">
                <ShieldAlert className="w-6 h-6 text-[#E2B755]" />
                คู่มือการเปิดใช้งานโปรแกรมครั้งแรก
              </h2>
              <p className="text-[#a0a5c0] text-sm font-light">
                โปรแกรมของเรามีความปลอดภัยสูง 100% แต่เนื่องจากการติดตั้งแบบ Standalone ไม่ได้ซื้อลิขสิทธิ์ใบรับรองจากทาง Microsoft (ซึ่งมีราคาสูงมาก) Windows อาจจะขึ้นระบบป้องกันของ SmartScreen
              </p>
            </div>
          </div>

          {/* Interactive tabs */}
          <div className="flex border-b border-[#30344b]/30 mt-6 overflow-x-auto gap-2">
            <button
              onClick={() => setActiveTab("smartscreen")}
              className={`pb-3 px-4 font-semibold text-sm transition-all relative shrink-0 ${
                activeTab === "smartscreen" ? "text-[#E2B755]" : "text-[#7e84a3] hover:text-[#f1f3f7]"
              }`}
            >
              1. แก้ปัญหา SmartScreen
              {activeTab === "smartscreen" && (
                <motion.div layoutId="activeTabIndicator" className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#E2B755]" />
              )}
            </button>
            <button
              onClick={() => setActiveTab("install")}
              className={`pb-3 px-4 font-semibold text-sm transition-all relative shrink-0 ${
                activeTab === "install" ? "text-[#E2B755]" : "text-[#7e84a3] hover:text-[#f1f3f7]"
              }`}
            >
              2. ขั้นตอนการติดตั้ง
              {activeTab === "install" && (
                <motion.div layoutId="activeTabIndicator" className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#E2B755]" />
              )}
            </button>
            <button
              onClick={() => setActiveTab("run")}
              className={`pb-3 px-4 font-semibold text-sm transition-all relative shrink-0 ${
                activeTab === "run" ? "text-[#E2B755]" : "text-[#7e84a3] hover:text-[#f1f3f7]"
              }`}
            >
              3. เริ่มเข้าใช้งานดวงชะตา
              {activeTab === "run" && (
                <motion.div layoutId="activeTabIndicator" className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#E2B755]" />
              )}
            </button>
          </div>

          {/* Tab contents */}
          <div className="pt-6 min-h-[180px]">
            <AnimatePresence mode="wait">
              {activeTab === "smartscreen" && (
                <motion.div
                  key="smartscreen"
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 10 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-4"
                >
                  <p className="text-sm text-[#a0a5c0] leading-relaxed">
                    เมื่อคุณดับเบิลคลิกไฟล์ติดตั้ง <code className="text-[#E2B755] bg-[#11131c] px-2 py-0.5 rounded font-mono text-xs">Aetox Astro Setup 1.0.0.exe</code> แล้วเจอหน้าจอป้องกันสีน้ำเงินของ Windows Defender SmartScreen:
                  </p>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="bg-[#11131c] p-4 rounded-xl border border-[#30344b]/50">
                      <div className="flex gap-2 text-[#E2B755] font-semibold text-xs mb-2">
                        <span className="w-5 h-5 rounded-full bg-[#E2B755]/10 border border-[#E2B755]/20 flex items-center justify-center text-xs">1</span>
                        <span>กดที่ปุ่มข้อมูลเพิ่มเติม (More info)</span>
                      </div>
                      <p className="text-[#7e84a3] text-xs leading-relaxed font-light">
                        เมื่อหน้าจอสีน้ำเงินขึ้นมา ให้คลิกลิงก์ที่มีคำว่า <strong className="text-white">"More info"</strong> หรือ <strong className="text-white">"ข้อมูลเพิ่มเติม"</strong> ใต้คำอธิบายข้อความเตือนของ Windows
                      </p>
                    </div>

                    <div className="bg-[#11131c] p-4 rounded-xl border border-[#30344b]/50">
                      <div className="flex gap-2 text-[#5DFEAA] font-semibold text-xs mb-2">
                        <span className="w-5 h-5 rounded-full bg-[#5DFEAA]/10 border border-[#5DFEAA]/20 flex items-center justify-center text-xs">2</span>
                        <span>กดปุ่มทำงานต่อไป (Run anyway)</span>
                      </div>
                      <p className="text-[#7e84a3] text-xs leading-relaxed font-light">
                        ปุ่มลับที่เรียกว่า <strong className="text-white">"Run anyway"</strong> หรือ <strong className="text-white">"เรียกใช้ต่อไป"</strong> จะปรากฏขึ้นมาที่ด้านล่าง ให้คลิกปุ่มนี้เพื่อเริ่มติดตั้งโปรแกรมได้ทันที
                      </p>
                    </div>
                  </div>
                </motion.div>
              )}

              {activeTab === "install" && (
                <motion.div
                  key="install"
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 10 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-4"
                >
                  <p className="text-sm text-[#a0a5c0] leading-relaxed">
                    ขั้นตอนหลังจากอนุญาตตัวติดตั้งให้ทำงาน:
                  </p>
                  
                  <div className="space-y-3">
                    <div className="flex items-center gap-3 text-xs bg-[#11131c] p-3 rounded-lg border border-[#30344b]/40">
                      <div className="w-6 h-6 rounded-full bg-[#E2B755]/20 text-[#E2B755] flex items-center justify-center font-bold">1</div>
                      <p className="text-[#a0a5c0]">หน้าจอติดตั้งจะเปิดขึ้นมา ให้กดเลือกตำแหน่งที่ต้องการบันทึกโปรแกรม หรือใช้ค่าเริ่มต้นแล้วกด <strong className="text-[#E2B755]">Next / Install</strong></p>
                    </div>
                    <div className="flex items-center gap-3 text-xs bg-[#11131c] p-3 rounded-lg border border-[#30344b]/40">
                      <div className="w-6 h-6 rounded-full bg-[#E2B755]/20 text-[#E2B755] flex items-center justify-center font-bold">2</div>
                      <p className="text-[#a0a5c0]">ตัวระบบจะคลายไฟล์ของ Next.js และ PyInstaller Engine ลงในตำแหน่งที่เลือกไว้ ใช้เวลาเพียง 5-10 วินาทีในการโหลด</p>
                    </div>
                    <div className="flex items-center gap-3 text-xs bg-[#11131c] p-3 rounded-lg border border-[#30344b]/40">
                      <div className="w-6 h-6 rounded-full bg-[#E2B755]/20 text-[#E2B755] flex items-center justify-center font-bold">3</div>
                      <p className="text-[#a0a5c0]">เมื่อติดตั้งเสร็จ ตัวโปรแกรมจะสร้าง Shortcut ไอคอนสีทองหรูหราบนหน้าจอ Desktop ของคุณ</p>
                    </div>
                  </div>
                </motion.div>
              )}

              {activeTab === "run" && (
                <motion.div
                  key="run"
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 10 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-4"
                >
                  <p className="text-sm text-[#a0a5c0] leading-relaxed">
                    การทำงานเมื่อดับเบิลคลิกไอคอนโปรแกรม <strong className="text-[#E2B755]">Aetox Astro</strong>:
                  </p>

                  <div className="bg-[#11131c] p-4 rounded-xl border border-[#30344b]/60 flex gap-3 items-start">
                    <Info className="w-5 h-5 text-[#3AB8FF] shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <h4 className="text-xs font-semibold text-white">ระบบจะประมวลผลดวงดาวภายในเวลา 1-2 วินาที</h4>
                      <p className="text-[#7e84a3] text-xs leading-relaxed font-light">
                        เมื่อเปิดโปรแกรม ตัวแอปพลิเคชันจะรัน Python Backend ในเบื้องหลังโดยอัตโนมัติบนพอร์ตสัญญาณที่ว่างในคอมพิวเตอร์ของคุณ จากนั้นตัวโปรแกรมจะโหลดหน้าจอโหราศาสตร์และวงล้อราศีจักรให้คุณกรอกวันเดือนปีเกิดเพื่อคำนวณชะตาได้ทันทีอย่างไร้กังวล
                      </p>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#30344b]/30 py-8 text-center text-xs text-[#7e84a3] font-light bg-[#11131c] relative z-10">
        <div className="max-w-6xl mx-auto px-6 space-y-2">
          <p>© {new Date().getFullYear()} Thai-Vedic Astrology Engine (Aetox Astro). All rights reserved.</p>
          <p className="text-[#4e5374]">จัดทำขึ้นเพื่อการคำนวณเชิงวิชาการดาราศาสตร์และโหราศาสตร์ไทย-เวทขั้นสูง</p>
        </div>
      </footer>

    </div>
  );
}
