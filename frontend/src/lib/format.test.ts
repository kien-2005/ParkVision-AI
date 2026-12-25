import { expect, test } from 'vitest'
import { formatTime, toIso, toLocalInput } from './format'

test('giờ địa phương dd/mm/yyyy hh:mm:ss', () => {
  expect(formatTime(new Date(2026, 0, 5, 7, 8, 9).toISOString())).toBe('05/01/2026 07:08:09')
})

test('datetime-local đổi qua lại ISO', () => {
  const date = new Date(2026, 11, 25, 9, 30)
  expect(toLocalInput(date)).toBe('2026-12-25T09:30')
  expect(toIso('2026-12-25T09:30')).toBe(date.toISOString())
})
