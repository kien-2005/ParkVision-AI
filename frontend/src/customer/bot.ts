import type { PublicLot } from '../lib/types'
import { distanceKm, known, plain, position, priceText, type Position } from './lib'
import type { OsmLot } from './osm'

export type Found = PublicLot & { km?: number }
export type Nearby = OsmLot & { km: number }
export type Answer = { text: string; lots?: Found[]; others?: Nearby[]; needsLocation?: boolean }

const HELP = 'Mình chưa hiểu câu này. Bạn thử hỏi: "bãi gần tôi", "bãi rẻ nhất", "Mỹ Đình còn chỗ không", "giờ mở cửa" hoặc "đăng ký chủ bãi".'
const free = (lot: PublicLot) => known(lot) && lot.empty > 0
const state = (lot: PublicLot) => (!known(lot) ? 'chưa có số liệu' : lot.empty ? `còn ${lot.empty}/${lot.total} chỗ` : 'hết chỗ')
const describe = (lot: PublicLot) =>
  `${lot.name} ${state(lot)}, giá ${priceText(lot)}${lot.openingHours ? `, mở cửa ${lot.openingHours}` : ''}.`

/** Xếp theo khoảng cách tới một điểm; bãi không có toạ độ nằm cuối. */
const nearest = (lots: PublicLot[], from: Position): Found[] =>
  lots.map((lot) => ({ ...lot, km: position(lot) ? distanceKm(from, position(lot)!) : undefined }))
    .sort((a, b) => (a.km ?? Infinity) - (b.km ?? Infinity))

const nearestOsm = (osm: OsmLot[], from: Position): Nearby[] =>
  osm.map((lot) => ({ ...lot, km: distanceKm(from, [lot.lat, lot.lon]) })).sort((a, b) => a.km - b.km).slice(0, 3)

/** Trả lời theo luật, chỉ dùng số liệu thật của các bãi công khai và bãi trên OpenStreetMap. */
export function reply(question: string, lots: PublicLot[], me?: Position, osm: OsmLot[] = []): Answer {
  const q = plain(question.trim())
  if (/chu bai|dang ky/.test(q))
    return { text: 'Bấm "Đăng ký" ở đầu trang, chọn "Chủ bãi xe" rồi điền tên bãi, địa chỉ, số chỗ và giá. Admin duyệt xong là bạn đăng nhập được.' }
  if (/^(xin )?chao\b|^(hi|hello|alo)\b/.test(q)) return { text: 'Chào bạn! Bạn muốn đỗ xe ở khu nào?' }
  const nearMe = /gan (toi|day|nhat|minh)|quanh (day|toi|minh)|o dau gan/.test(q)
  if (!lots.length && !(nearMe && osm.length)) return { text: 'Chưa có bãi nào được công khai.' }

  // khu vực được nhắc tới: tên bãi bỏ chữ "Bãi"
  const named = lots.filter((lot) => q.includes(plain(lot.name).replace(/^bai (do |xe )*/, '')))
  if (named.length) {
    const target = named[0]
    const at = position(target)
    const bare = q === plain(target.name).replace(/^bai (do |xe )*/, '')
    const looking = at && (bare || /\b(gan|den|quanh)\b/.test(q))
    const around = looking ? nearest(lots.filter((lot) => !named.includes(lot) && free(lot)), at).slice(0, 2) : []
    const others = looking && osm.length ? nearestOsm(osm, at) : undefined
    return { text: named.map(describe).join(' ') + (around.length ? ' Các bãi còn chỗ gần đó:' : ''), lots: [...named, ...around], others }
  }

  if (nearMe) {
    if (!me) return { text: 'Cho mình biết vị trí của bạn để tìm bãi gần nhất nhé.', needsLocation: true }
    const found = nearest(lots.filter(free), me).slice(0, 3)
    const others = osm.length ? nearestOsm(osm, me) : undefined
    if (found.length) return { text: 'Các bãi còn chỗ gần bạn nhất:', lots: found, others }
    return { text: others ? 'Chưa bãi nào của ParkVision báo còn chỗ.' : 'Hiện không bãi nào báo còn chỗ.', others }
  }
  if (/re nhat|gia re|gia thap|\bre\b/.test(q)) {
    const found = lots.filter((lot) => free(lot) && lot.pricePerHour != null).sort((a, b) => a.pricePerHour! - b.pricePerHour!).slice(0, 3)
    return found.length ? { text: 'Các bãi còn chỗ, giá thấp trước:', lots: found } : { text: 'Hiện không bãi nào báo còn chỗ.' }
  }
  if (/mo cua|dong cua|may gio/.test(q))
    return { text: lots.map((lot) => `${lot.name}: ${lot.openingHours ?? 'chưa rõ giờ'}`).join('; ') + '.' }
  if (/\bgia\b|bao nhieu tien|phi gui/.test(q))
    return { text: lots.map((lot) => `${lot.name}: ${priceText(lot)}`).join('; ') + '.' }
  if (/con cho|cho trong|bai trong|con trong/.test(q)) {
    const found = lots.filter(free).sort((a, b) => b.empty - a.empty).slice(0, 3)
    return found.length ? { text: 'Các bãi đang còn nhiều chỗ nhất:', lots: found } : { text: 'Hiện không bãi nào báo còn chỗ.' }
  }
  return { text: HELP }
}
