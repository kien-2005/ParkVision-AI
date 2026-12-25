export type SlotStatus = 'EMPTY' | 'OCCUPIED' | 'UNKNOWN'
export type Point = [number, number]
export type Lot = { id: number; name: string; address: string | null }
export type Area = { id: number; lotId: number; name: string }
export type Camera = { id: number; lotId: number; name: string; sourceUrl: string | null; lastSeenAt: string | null }
export type SlotShape = { id: string; polygon: Point[] }
export type SlotConfig = { areaId: number | null; slots: SlotShape[] }
export type SlotView = { id: number; code: string; areaId: number; cameraId: number; status: SlotStatus; updatedAt: string }
export type Status = { total: number; empty: number; occupied: number; unknown: number; occupancyRate: number; slots: SlotView[] }
export type Alert = { id: number; cameraId: number; message: string; openedAt: string; closedAt: string | null }
export type HistoryRow = { slotId: number; code: string; status: SlotStatus; at: string }

export const STATUS_LABEL: Record<SlotStatus, string> = { EMPTY: 'Trống', OCCUPIED: 'Có xe', UNKNOWN: 'Không rõ' }
