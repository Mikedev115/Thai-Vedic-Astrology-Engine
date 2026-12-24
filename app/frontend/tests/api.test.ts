import { expect, it } from 'vitest'
import { messageOf } from '../src/lib/api'

it('shows Thai messages as they are and hides everything else', () => {
  expect(messageOf(new Error('ไม่พบดวงนี้ในคลัง'))).toBe('ไม่พบดวงนี้ในคลัง')
  expect(messageOf('ยกเลิกแล้ว')).toBe('ยกเลิกแล้ว')
  for (const e of [new Error('json: cannot unmarshal string into Go value'), '', undefined, { a: 1 }]) {
    expect(messageOf(e)).toBe('เกิดข้อผิดพลาดในโปรแกรม กรุณาลองใหม่อีกครั้ง')
  }
})
