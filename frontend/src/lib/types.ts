import type { VehicleOffer } from './vehicles'

export type SlotStatus = 'EMPTY' | 'OCCUPIED' | 'UNKNOWN'
export type Point = [number, number]
export type Lot = { id: number; name: string; address: string | null; publicVisible?: boolean }
export type Area = { id: number; lotId: number; name: string }
export type Camera = { id: number; lotId: number; name: string; sourceUrl: string | null; lastSeenAt: string | null }
export type SlotShape = { id: string; polygon: Point[] }
export type SlotConfig = { areaId: number | null; slots: SlotShape[] }
export type SlotView = { id: number; code: string; areaId: number; cameraId: number; status: SlotStatus; updatedAt: string }
export type Status = { total: number; empty: number; occupied: number; unknown: number; occupancyRate: number; slots: SlotView[] }
export type Alert = { id: number; cameraId: number; message: string; openedAt: string; closedAt: string | null }
export type HistoryRow = { slotId: number; code: string; status: SlotStatus; at: string }

export const STATUS_LABEL: Record<SlotStatus, string> = { EMPTY: 'Trống', OCCUPIED: 'Có xe', UNKNOWN: 'Không rõ' }
export type Traffic = {
  hours: { hour: string; in: number; out: number }[]
  kinds: { kind: string; count: number }[]
  stops: { count: number; avgSeconds: number }
}
export type VehicleRecord = {
  id: number; cameraId: number; runId: string; trackId: number; kind: string; state: 'moving' | 'stopped' | 'parked'
  firstSeen: string; lastSeen: string; maxStillSeconds: number; trail?: Point[]
}
export type Line = { id: string; a: Point; b: Point }
export type Zone = { id: string; polygon: Point[] }
export type Scene = { lines: Line[]; zones: Zone[] }
export type PublicLot = {
  id: number; name: string; address: string | null; total: number; empty: number; occupied: number; unknown: number
  latitude: number | null; longitude: number | null; pricePerHour: number | null; openingHours: string | null
  hasImage: boolean; updatedAt: string | null
} & VehicleOffer
export type PublicSlot = { code: string; status: 'EMPTY' | 'OCCUPIED' | 'UNKNOWN' | 'RESERVED'; polygon: Point[] }
export type PublicDetail = { lot: PublicLot; cameras: { slots: PublicSlot[] }[] }
export type ParkingSession = {
  id: number; plate: string; enteredAt: string; exitedAt: string | null; pricePerHour: number; fee: number
  enteredBy: string | null; exitedBy: string | null
}
export type Revenue = { count: number; total: number; days: { day: string; count: number; total: number }[] }
