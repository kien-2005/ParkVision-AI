import { expect, test } from 'vitest'
import { nextCode, removedCodes, toPercent } from './draw'

test('toPercent theo ảnh đã co giãn, kẹp trong 0..100', () => {
  const rect = { left: 100, top: 50, width: 300, height: 150 }
  expect(toPercent(200, 100, rect)).toEqual([33.333, 33.333])
  expect(toPercent(0, 999, rect)).toEqual([0, 100])
})

test('nextCode lấy số lớn nhất cộng một', () => {
  expect(nextCode([])).toBe('S01')
  expect(nextCode(['S02', 'S10', 'VIP'])).toBe('S11')
})

test('removedCodes', () => {
  expect(removedCodes(['S01', 'S02'], ['S01', 'A1'])).toEqual(['S02'])
})
