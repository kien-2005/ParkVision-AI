import { money } from './format'

/** Sức chứa và giá qua đêm / theo tháng, riêng ô tô và xe máy. */
export type VehicleOffer = {
  carSlots?: number | null; carOvernight?: number | null; carMonthly?: number | null
  motoSlots?: number | null; motoOvernight?: number | null; motoMonthly?: number | null
}

export const VEHICLES = [['car', 'Ô tô'], ['moto', 'Xe máy']] as const

export const prices = (offer: VehicleOffer, kind: 'car' | 'moto') =>
  [[offer[`${kind}Overnight`], 'đêm'], [offer[`${kind}Monthly`], 'tháng']]
    .filter((p): p is [number, string] => p[0] != null)
    .map(([value, unit]) => `${money(value)}/${unit}`).join(', ')

/** Ví dụ "20 ô tô, 50 xe máy"; chuỗi rỗng khi chưa khai. */
export const capacity = (offer: VehicleOffer) =>
  VEHICLES.filter(([kind]) => offer[`${kind}Slots`]).map(([kind, name]) => `${offer[`${kind}Slots`]} ${name.toLowerCase()}`).join(', ')
