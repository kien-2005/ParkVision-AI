import { expect, test } from 'vitest'
import { rangeError } from './report'

test('kiểm tra khoảng thời gian', () => {
  expect(rangeError('', '2026-12-25T00:00')).toBe('Chọn đủ thời gian từ và đến')
  expect(rangeError('2026-12-25T00:00', '2026-12-24T00:00')).toBe('Thời gian "từ" phải trước "đến"')
  expect(rangeError('2026-11-01T00:00', '2026-12-02T00:01')).toBe('Khoảng tối đa là 31 ngày')
  expect(rangeError('2026-11-01T00:00', '2026-12-02T00:00')).toBeNull()
})

test('năm gõ quá 4 chữ số là ngày không hợp lệ', () => {
  expect(rangeError('20261-01-01T00:00', '2026-12-02T00:00')).toBe('Ngày không hợp lệ')
})
