import { expect, test } from 'vitest'
import { count, merge } from './slots'
import type { SlotView } from './types'

const view = (code: string, status: SlotView['status'], cameraId = 1): SlotView =>
  ({ id: 1, code, status, cameraId, areaId: 1, updatedAt: '' })
const shape = (id: string) => ({ id, polygon: [[0, 0], [1, 0], [1, 1]] as [number, number][] })

test('merge ghép theo mã và camera, thiếu thì không rõ', () => {
  const drawn = merge([shape('S01'), shape('S02')], [view('S01', 'OCCUPIED'), view('S02', 'EMPTY', 2)], 1)
  expect(drawn.map((s) => [s.code, s.status])).toEqual([['S01', 'OCCUPIED'], ['S02', 'UNKNOWN']])
})

test('count bỏ ô không rõ khỏi tỷ lệ', () => {
  expect(count([view('a', 'OCCUPIED'), view('b', 'EMPTY'), view('c', 'UNKNOWN')]))
    .toEqual({ total: 3, empty: 1, occupied: 1, unknown: 1, rate: 0.5 })
  expect(count([]).rate).toBe(0)
})
