import type { Point, SlotShape, SlotStatus, SlotView } from './types'

export type DrawnSlot = { code: string; polygon: Point[]; status: SlotStatus | 'DRAFT' }

export const merge = (shapes: SlotShape[], views: SlotView[], cameraId: number): DrawnSlot[] =>
  shapes.map(({ id, polygon }) => ({
    code: id,
    polygon,
    status: views.find((v) => v.cameraId === cameraId && v.code === id)?.status ?? 'UNKNOWN',
  }))

export function count(views: SlotView[]) {
  const empty = views.filter((v) => v.status === 'EMPTY').length
  const occupied = views.filter((v) => v.status === 'OCCUPIED').length
  const rate = empty + occupied === 0 ? 0 : occupied / (empty + occupied)
  return { total: views.length, empty, occupied, unknown: views.length - empty - occupied, rate }
}
