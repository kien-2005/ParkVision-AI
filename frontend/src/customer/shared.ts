import { money } from '../lib/format'

export const KINDS = { OUTDOOR: 'Bãi ngoài trời', INDOOR: 'Bãi trong nhà', BASEMENT: 'Hầm gửi xe' }
export const PAYMENTS = { PER_VISIT: 'Theo lượt', HOURLY: 'Theo giờ', MONTHLY: 'Theo tháng', FREE: 'Miễn phí' }
const PER = { PER_VISIT: '/lượt', HOURLY: '/giờ', MONTHLY: '/tháng', FREE: '' }

export type SharedLot = {
  id: number; name: string; address: string; latitude: number; longitude: number
  kind: keyof typeof KINDS; payment: keyof typeof PAYMENTS; price: number | null; rating: number | null; comment: string | null
}

export const sharedFacts = (lot: SharedLot) =>
  [KINDS[lot.kind], lot.payment === 'FREE' ? 'Miễn phí' : lot.price != null ? `${money(lot.price)}${PER[lot.payment]}` : PAYMENTS[lot.payment],
    lot.rating && `${lot.rating}/5 sao`, lot.comment && `“${lot.comment}”`].filter(Boolean).join(' · ')
