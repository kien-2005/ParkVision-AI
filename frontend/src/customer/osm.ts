import { api } from '../lib/api'
import { sharedFacts, type SharedLot } from './shared'

/** Bãi lấy từ OpenStreetMap (ai-service/import_osm.py): chỉ có vị trí, không đếm được chỗ trống. */
export type OsmLot = {
  id: string; name: string; address: string | null; lat: number; lon: number
  capacity: number | null; fee: boolean | null; hours: string | null
  note?: string // bãi do cộng đồng chia sẻ
}

export const osmFacts = (lot: OsmLot) =>
  [lot.note, lot.capacity && `Sức chứa: ${lot.capacity}`, lot.fee === true && 'Có thu phí', lot.fee === false && 'Miễn phí', lot.hours && `Mở: ${lot.hours}`]
    .filter(Boolean).join(' · ')

export const isNamed = (lot: OsmLot) => !['Bãi đỗ xe', 'Hầm gửi xe', 'Nhà để xe nhiều tầng'].includes(lot.name)

const list = <T>(path: string) => api<T[]>(path).then((found) => (Array.isArray(found) ? found : []), () => [] as T[])

/** Bãi không đếm được chỗ: cộng đồng chia sẻ (đã duyệt) rồi tới OpenStreetMap. Tải hỏng phần nào thì bỏ phần đó. */
export async function loadOtherLots(): Promise<OsmLot[]> {
  const [shared, osm] = await Promise.all([list<SharedLot>('/api/public/shared-lots'), list<OsmLot>('/osm-parking.json')])
  return [
    ...shared.map((lot) => ({
      id: `share-${lot.id}`, name: lot.name, address: lot.address, lat: lot.latitude, lon: lot.longitude,
      capacity: null, fee: null, hours: null, note: `Cộng đồng chia sẻ · ${sharedFacts(lot)}`,
    })),
    ...osm,
  ]
}
