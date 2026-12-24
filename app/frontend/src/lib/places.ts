import { api } from './api'
import type { Place } from './types'

/** The six regions of the National Geographic Committee, to shorten the list of provinces. */
export const REGIONS: Record<string, string[]> = Object.fromEntries(Object.entries({
  เหนือ: 'เชียงใหม่ เชียงราย ลำพูน ลำปาง แพร่ น่าน พะเยา แม่ฮ่องสอน อุตรดิตถ์',
  อีสาน: 'กาฬสินธุ์ ขอนแก่น ชัยภูมิ นครพนม นครราชสีมา บึงกาฬ บุรีรัมย์ มหาสารคาม มุกดาหาร ยโสธร ร้อยเอ็ด เลย ศรีสะเกษ สกลนคร สุรินทร์ หนองคาย หนองบัวลำภู อุดรธานี อุบลราชธานี อำนาจเจริญ',
  กลาง: 'กรุงเทพมหานคร กำแพงเพชร ชัยนาท นครนายก นครปฐม นครสวรรค์ นนทบุรี ปทุมธานี พระนครศรีอยุธยา พิจิตร พิษณุโลก เพชรบูรณ์ ลพบุรี สมุทรปราการ สมุทรสงคราม สมุทรสาคร สระบุรี สิงห์บุรี สุโขทัย สุพรรณบุรี อ่างทอง อุทัยธานี',
  ตะวันออก: 'จันทบุรี ฉะเชิงเทรา ชลบุรี ตราด ปราจีนบุรี ระยอง สระแก้ว',
  ตะวันตก: 'กาญจนบุรี ตาก ประจวบคีรีขันธ์ เพชรบุรี ราชบุรี',
  ใต้: 'กระบี่ ชุมพร ตรัง นครศรีธรรมราช นราธิวาส ปัตตานี พังงา พัทลุง ภูเก็ต ยะลา ระนอง สงขลา สตูล สุราษฎร์ธานี',
}).map(([region, provinces]) => [region, provinces.split(' ')]))

/** Cities abroad that can be picked at once. Every other one is found on the internet. */
export const ABROAD: Place[] = ([
  ['Vientiane', 'ลาว', 17.9757, 102.6331, 'Asia/Vientiane'],
  ['Phnom Penh', 'กัมพูชา', 11.5564, 104.9282, 'Asia/Phnom_Penh'],
  ['Yangon', 'เมียนมา', 16.8409, 96.1735, 'Asia/Yangon'],
  ['Kuala Lumpur', 'มาเลเซีย', 3.139, 101.6869, 'Asia/Kuala_Lumpur'],
  ['Singapore', 'สิงคโปร์', 1.3521, 103.8198, 'Asia/Singapore'],
  ['Hong Kong', 'ฮ่องกง', 22.3193, 114.1694, 'Asia/Hong_Kong'],
  ['Taipei', 'ไต้หวัน', 25.033, 121.5654, 'Asia/Taipei'],
  ['Seoul', 'เกาหลีใต้', 37.5665, 126.978, 'Asia/Seoul'],
  ['Tokyo', 'ญี่ปุ่น', 35.6762, 139.6503, 'Asia/Tokyo'],
  ['Sydney', 'ออสเตรเลีย', -33.8688, 151.2093, 'Australia/Sydney'],
  ['Dubai', 'สหรัฐอาหรับเอมิเรตส์', 25.2048, 55.2708, 'Asia/Dubai'],
  ['London', 'สหราชอาณาจักร', 51.5074, -0.1278, 'Europe/London'],
  ['Paris', 'ฝรั่งเศส', 48.8566, 2.3522, 'Europe/Paris'],
  ['Berlin', 'เยอรมนี', 52.52, 13.405, 'Europe/Berlin'],
  ['Stockholm', 'สวีเดน', 59.3293, 18.0686, 'Europe/Stockholm'],
  ['New York', 'สหรัฐอเมริกา', 40.7128, -74.006, 'America/New_York'],
  ['Los Angeles', 'สหรัฐอเมริกา', 34.0522, -118.2437, 'America/Los_Angeles'],
] as [string, string, number, number, string][]).map(([name, province, lat, lon, timezone]) => ({ name, province, lat, lon, timezone }))

let list: Promise<Place[]> | undefined
/** Every place of Thailand, read once. */
export function allPlaces(): Promise<Place[]> {
  list ??= api.AllPlaces().catch((e) => {
    list = undefined // a failure is not kept, so a retry can work
    throw e
  })
  return list
}
