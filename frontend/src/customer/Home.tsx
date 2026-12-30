import { CircleDollarSign, Heart, Layers, LocateFixed, MapPin, Navigation, PanelLeftClose, PanelLeftOpen, Search, SlidersHorizontal } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api, send } from '../lib/api'
import { money } from '../lib/format'
import { capacity } from '../lib/vehicles'
import type { PublicLot } from '../lib/types'
import { usePolling } from '../lib/usePolling'
import { directions, distanceKm, isOld, known, matches, position, priceText, type Position } from './lib'
import LotMap from './LotMap'
import { isNamed, loadOtherLots, type OsmLot } from './osm'
import OsmList from './OsmList'

const chip = 'flex items-center justify-center gap-1.5 rounded-full! px-4! py-2 font-semibold'
const chosen = 'border-cyan! bg-tint! text-cyan'

export default function Home({ driver }: { driver: boolean }) {
  const [saved, setSaved] = useState<number[]>([])
  const [onlySaved, setOnlySaved] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [osm, setOsm] = useState<OsmLot[]>([])
  const [showOsm, setShowOsm] = useState(true)

  useEffect(() => {
    // lớp phụ: tải không được thì trang vẫn dùng bình thường
    void loadOtherLots().then(setOsm)
  }, [])
  const { data, error } = usePolling(() => api<PublicLot[]>('/api/public/lots'), 5000, [])
  const [filter, setFilter] = useState({ query: '', distance: '', price: '', empty: '' })
  const [sort, setSort] = useState<'near' | 'price'>('near')
  const [filtering, setFiltering] = useState(false)
  const [hidden, setHidden] = useState(false)
  const [me, setMe] = useState<Position>()
  const [locating, setLocating] = useState('')
  const navigate = useNavigate()
  const open = useCallback((id: number) => navigate(`/khach/${id}`), [navigate])
  const set = (key: keyof typeof filter, value: string) => setFilter((old) => ({ ...old, [key]: value }))
  const active = [filter.distance && me, filter.price, filter.empty].filter(Boolean).length

  function locate() {
    if (!navigator.geolocation) return setLocating('Trình duyệt này không lấy được vị trí.')
    setLocating('Đang lấy vị trí…')
    navigator.geolocation.getCurrentPosition(
      (p) => { setMe([p.coords.latitude, p.coords.longitude]); setLocating('') },
      () => setLocating('Không lấy được vị trí. Hãy cho phép trang dùng vị trí (cần địa chỉ https hoặc localhost).'),
      { timeout: 10000 },
    )
  }

  useEffect(() => {
    if (!driver) return
    api<number[]>('/api/favorites').then(setSaved).catch((e) => setSaveError(e.message))
  }, [driver])

  async function toggleSaved(id: number) {
    const on = !saved.includes(id)
    try {
      await api<unknown>(`/api/favorites/${id}`, send(on ? 'PUT' : 'DELETE'))
      setSaved((old) => (on ? [...old, id] : old.filter((other) => other !== id)))
      setSaveError('')
    } catch (e) {
      setSaveError((e as Error).message)
    }
  }

  const lots = useMemo(() => {
    const far = (lot: PublicLot) => (me && position(lot) ? distanceKm(me, position(lot)!) : Infinity)
    const cost = (lot: PublicLot) => lot.pricePerHour ?? Infinity
    return (data ?? [])
      .filter((lot) => !driver || !onlySaved || saved.includes(lot.id))
      .filter((lot) => matches(lot, filter.query))
      .filter((lot) => !me || !filter.distance || far(lot) <= Number(filter.distance))
      .filter((lot) => !filter.price || (lot.pricePerHour != null && lot.pricePerHour <= Number(filter.price)))
      .filter((lot) => !filter.empty || (known(lot) && lot.empty >= Number(filter.empty)))
      .map((lot) => ({ ...lot, km: far(lot) }))
      .sort((a, b) => (sort === 'price' ? cost(a) - cost(b) || 0 : me ? a.km - b.km : 0))
  }, [data, filter, me, sort, driver, onlySaved, saved])

  // bãi OSM không có giá, số chỗ hay mục đã lưu nên ẩn khi đang lọc theo những thứ đó
  const others = useMemo(() => {
    if (!showOsm || filter.price || filter.empty || (driver && onlySaved)) return []
    return osm
      .filter((lot) => matches(lot, filter.query))
      .map((lot) => ({ ...lot, km: me ? distanceKm(me, [lot.lat, lot.lon]) : Infinity }))
      .filter((lot) => !me || !filter.distance || lot.km <= Number(filter.distance))
      .sort((a, b) => (me ? a.km - b.km : Number(isNamed(b)) - Number(isNamed(a))))
  }, [osm, showOsm, filter, me, driver, onlySaved])

  return (
    <div className="relative flex flex-col md:block md:h-[calc(100dvh-4.5rem)]">
      <div className="h-[45dvh] md:absolute md:inset-0 md:h-full">
        <LotMap lots={lots} me={me} onOpen={open} panel={!hidden} extra={others} />
      </div>

      <button className="primary absolute top-3 right-3 z-10 flex items-center gap-2 rounded-full! px-4! py-2.5 shadow-lg" onClick={locate}>
        <LocateFixed className="size-4" aria-hidden />Định vị tôi
      </button>

      {hidden && (
        <button className="absolute top-3 left-3 z-10 hidden shadow-lg md:block" aria-label="Mở bảng tìm kiếm" onClick={() => setHidden(false)}>
          <PanelLeftOpen className="size-5" aria-hidden />
        </button>
      )}

      <section className={`relative z-10 -mt-4 rounded-t-3xl bg-panel shadow-xl md:absolute md:top-3 md:bottom-3 md:left-4 md:mt-0 md:w-[25rem] md:overflow-y-auto md:rounded-3xl ${hidden ? 'md:hidden' : ''}`}>
        <div className="p-4">
          <div className="flex items-center gap-2">
            <button className="hidden md:block" aria-label="Thu gọn bảng tìm kiếm" onClick={() => setHidden(true)}>
              <PanelLeftClose className="size-5" aria-hidden />
            </button>
            <label className="flex flex-1 items-center gap-2 rounded-2xl border border-line bg-panel p-1.5 pl-3 shadow-sm focus-within:border-cyan">
              <span className="sr-only">Tìm bãi xe</span>
              <MapPin className="size-5 shrink-0 text-cyan" aria-hidden />
              <input type="search" className="min-w-0 flex-1 border-0! px-0! text-base" placeholder="Bạn muốn đỗ xe ở đâu?"
                value={filter.query} onChange={(e) => set('query', e.target.value)} />
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-cyan text-white"><Search className="size-5" aria-hidden /></span>
            </label>
          </div>
          <p className="mt-2 text-center text-xs text-muted">Số chỗ do AI đếm từ camera, có thể sai sót. Hãy kiểm tra lại trước khi đi.</p>
          {locating && <p className="mt-2 text-center text-muted">{locating}</p>}

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="w-14 text-muted">Sắp xếp</span>
            <button aria-pressed={sort === 'near'} className={`${chip} ${sort === 'near' ? chosen : ''}`}
              onClick={() => { setSort('near'); if (!me) locate() }}>
              <MapPin className="size-4" aria-hidden />Gần nhất
            </button>
            <button aria-pressed={sort === 'price'} className={`${chip} ${sort === 'price' ? chosen : ''}`} onClick={() => setSort('price')}>
              <CircleDollarSign className="size-4" aria-hidden />Giá thấp
            </button>
            {driver && (
              <button aria-pressed={onlySaved} className={`${chip} ${onlySaved ? chosen : ''}`} onClick={() => setOnlySaved(!onlySaved)}>
                <Heart className="size-4" aria-hidden />Đã lưu
              </button>
            )}
          </div>
          <div className="mt-2 flex items-center gap-2">
            <span className="w-14 text-muted">Lọc</span>
            <button aria-expanded={filtering} aria-label="Bộ lọc" className={`${chip} min-w-56 ${active ? chosen : ''}`}
              onClick={() => setFiltering(!filtering)}>
              <SlidersHorizontal className="size-4" aria-hidden />
              {me && filter.distance ? `Trong ${filter.distance} km` : 'Bộ lọc'}{active > 1 && ` (+${active - 1})`}
            </button>
          </div>
          <div className="mt-2 flex items-center gap-2">
            <span className="w-14 text-muted">Lớp</span>
            <button aria-pressed={showOsm} className={`${chip} ${showOsm ? chosen : ''}`} onClick={() => setShowOsm(!showOsm)}>
              <Layers className="size-4" aria-hidden />Bãi khác
            </button>
          </div>

          {filtering && (
            <div className="mt-3 grid grid-cols-3 gap-2 rounded-2xl bg-bg p-3">
              <label className="grid gap-1 text-xs font-medium text-muted">Khoảng cách
                <select disabled={!me} value={filter.distance} onChange={(e) => set('distance', e.target.value)}>
                  <option value="">{me ? 'Mọi nơi' : 'Cần vị trí'}</option>
                  {[2, 3, 10, 50].map((km) => <option key={km} value={km}>Trong {km} km</option>)}
                </select>
              </label>
              <label className="grid gap-1 text-xs font-medium text-muted">Giá tối đa
                <select value={filter.price} onChange={(e) => set('price', e.target.value)}>
                  <option value="">Mọi giá</option>
                  {[15000, 20000, 30000].map((p) => <option key={p} value={p}>{money(p)}/giờ</option>)}
                </select>
              </label>
              <label className="grid gap-1 text-xs font-medium text-muted">Số chỗ trống
                <select value={filter.empty} onChange={(e) => set('empty', e.target.value)}>
                  <option value="">Tất cả</option>
                  {[1, 5, 10].map((n) => <option key={n} value={n}>Từ {n} chỗ</option>)}
                </select>
              </label>
            </div>
          )}
        </div>

        <div className="border-t border-line p-4">
          <p className="text-base font-bold uppercase">{me ? 'Bãi đỗ gần bạn' : 'Bãi đỗ xe'}</p>
          {data && <p className="text-xs font-semibold uppercase text-muted">{lots.length} kết quả</p>}
          {(error || saveError) && <p role="alert" className="error mt-3">{error || saveError}</p>}

          <ul className="mt-3 grid gap-3">
            {lots.map((lot) => {
              const at = position(lot)
              return (
                <li key={lot.id} className="relative rounded-2xl border border-line bg-panel p-4 shadow-sm hover:border-cyan">
                  {/* vùng bấm của đường dẫn phủ cả thẻ; nút Dẫn đường nằm đè lên trên */}
                  <Link to={`/khach/${lot.id}`} className="text-fg after:absolute after:inset-0">
                    <h2 className={`my-0 ${driver ? 'pr-10' : ''}`}>{lot.name}</h2>
                  </Link>
                  {driver && (
                    <button aria-label={`${saved.includes(lot.id) ? 'Bỏ lưu' : 'Lưu'} ${lot.name}`} aria-pressed={saved.includes(lot.id)}
                      className="absolute! top-3 right-3 rounded-full! border-0!" onClick={() => toggleSaved(lot.id)}>
                      <Heart className={`size-5 text-cyan ${saved.includes(lot.id) ? 'fill-current' : ''}`} aria-hidden />
                    </button>
                  )}
                  {lot.address && <p className="text-muted">{lot.address}</p>}
                  <p className="mt-1 font-semibold">
                    <span className={!known(lot) ? 'text-unknown' : lot.empty ? 'text-empty' : 'text-occupied'}>
                      {!known(lot) ? 'Chưa có số liệu' : lot.empty ? `Còn ${lot.empty}/${lot.total} chỗ` : 'Hết chỗ'}
                    </span>
                    <span className="font-normal text-muted"> · {priceText(lot)}</span>
                  </p>
                  {capacity(lot) && <p className="text-muted">Sức chứa: {capacity(lot)}</p>}
                  {known(lot) && isOld(lot) && <p className="text-xs text-warn">Số liệu có thể đã cũ</p>}
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <span className="font-bold text-warn">
                      {Number.isFinite(lot.km) && `${lot.km < 10 ? lot.km.toFixed(2) : Math.round(lot.km)} km`}
                    </span>
                    {at && (
                      <a href={directions(at)} target="_blank" rel="noreferrer" aria-label={`Dẫn đường đến ${lot.name}`}
                        className="relative flex items-center gap-1.5 rounded-xl border border-cyan/30 bg-tint px-3 py-2 font-semibold">
                        <Navigation className="size-4" aria-hidden />Dẫn đường
                      </a>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
          {data && !lots.length && <p className="mt-3 text-muted">{onlySaved && !saved.length ? 'Bạn chưa lưu bãi nào. Bấm hình trái tim trên bãi để lưu.' : data.length ? 'Không có bãi nào khớp bộ lọc.' : 'Chưa có bãi nào được công khai.'}</p>}
          <OsmList lots={others} />
        </div>
      </section>
    </div>
  )
}
