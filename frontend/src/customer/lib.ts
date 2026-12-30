import { money } from '../lib/format'
import type { PublicLot } from '../lib/types'
import { prices, VEHICLES } from '../lib/vehicles'

export type Position = [number, number]

export const STATUS_TEXT: Record<string, string> = { EMPTY: 'Còn trống', OCCUPIED: 'Đã có xe', UNKNOWN: 'Chưa xác định', RESERVED: 'Đã đặt trước' }

export const plain = (text: string) => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd')

/** Tìm theo tên hoặc địa chỉ, gõ có dấu hay không đều được. */
export const matches = (lot: { name: string; address: string | null }, query: string) => plain(`${lot.name} ${lot.address ?? ''}`).includes(plain(query.trim()))

export function distanceKm([lat1, lon1]: Position, [lat2, lon2]: Position) {
  const rad = Math.PI / 180
  const a = Math.sin(((lat2 - lat1) * rad) / 2) ** 2
    + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lon2 - lon1) * rad) / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(a))
}

export const position = (lot: PublicLot): Position | null =>
  lot.latitude == null || lot.longitude == null ? null : [lot.latitude, lot.longitude]

export const known = (lot: PublicLot) => lot.total > 0 && lot.unknown < lot.total
export function priceText(lot: PublicLot) {
  if (lot.pricePerHour === 0) return 'Miễn phí'
  if (lot.pricePerHour != null) return `${money(lot.pricePerHour)}/giờ`
  const offered = VEHICLES.map(([kind, name]) => prices(lot, kind) && `${name} ${prices(lot, kind)}`).filter(Boolean)
  return offered.join(' · ') || 'Chưa có giá'
}
export const directions = ([lat, lon]: Position) => `https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}`

/** AI ngừng gửi quá 2 phút thì số chỗ trống không còn đáng tin. */
export const isOld = (lot: PublicLot) => !lot.updatedAt || Date.now() - Date.parse(lot.updatedAt) > 120000
export const updatedText = (lot: PublicLot) =>
  lot.updatedAt ? new Date(lot.updatedAt).toLocaleString('vi-VN') : 'Chưa có'
