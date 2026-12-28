import { LocateFixed, MapPin, Search } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../lib/api'
import { money } from '../lib/format'
import type { PublicLot } from '../lib/types'
import { usePolling } from '../lib/usePolling'
import { distanceKm, isOld, known, matches, position, priceText, type Position } from './lib'
import LotMap from './LotMap'

export default function Home() {
  const { data, error } = usePolling(() => api<PublicLot[]>('/api/public/lots'), 5000, [])
  const [filter, setFilter] = useState({ query: '', distance: '', price: '', empty: '' })
  const [me, setMe] = useState<Position>()
  const [locating, setLocating] = useState('')
  const navigate = useNavigate()
  const open = useCallback((id: number) => navigate(`/khach/${id}`), [navigate])
  const set = (key: keyof typeof filter, value: string) => setFilter((old) => ({ ...old, [key]: value }))

  function locate() {
    if (!navigator.geolocation) return setLocating('Trình duyệt này không lấy được vị trí.')
    setLocating('Đang lấy vị trí…')
    navigator.geolocation.getCurrentPosition(
      (p) => { setMe([p.coords.latitude, p.coords.longitude]); setLocating('') },
      () => setLocating('Không lấy được vị trí. Hãy cho phép trang dùng vị trí (cần địa chỉ https hoặc localhost).'),
      { timeout: 10000 },
    )
  }

  const lots = useMemo(() => {
    const far = (lot: PublicLot) => (me && position(lot) ? distanceKm(me, position(lot)!) : Infinity)
    return (data ?? [])
      .filter((lot) => matches(lot, filter.query))
      .filter((lot) => !me || !filter.distance || far(lot) <= Number(filter.distance))
      .filter((lot) => !filter.price || (lot.pricePerHour != null && lot.pricePerHour <= Number(filter.price)))
      .filter((lot) => !filter.empty || (known(lot) && lot.empty >= Number(filter.empty)))
      .map((lot) => ({ ...lot, km: far(lot) }))
      .sort((a, b) => (me ? a.km - b.km : 0))
  }, [data, filter, me])

  return (
    <>
      <h1 className="mb-1">Tìm chỗ gửi xe</h1>
      <p className="mb-4 text-muted">Xem bãi nào còn trống trước khi đến. Số chỗ tự cập nhật.</p>

      <div className="mb-3 flex flex-wrap gap-2">
        <label className="relative min-w-52 flex-1">
          <span className="sr-only">Tìm bãi xe</span>
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <input type="search" className="w-full py-3 pl-9 text-base" placeholder="Tên bãi hoặc địa chỉ…"
            value={filter.query} onChange={(e) => set('query', e.target.value)} />
        </label>
        <button className="primary flex items-center justify-center gap-2 py-3" onClick={locate}>
          <LocateFixed className="size-4" aria-hidden />Vị trí của tôi
        </button>
      </div>
      {locating && <p className="mb-3 text-muted">{locating}</p>}

      <div className="mb-4 grid grid-cols-3 gap-2">
        <label className="grid gap-1 text-xs font-medium text-muted">Khoảng cách
          <select disabled={!me} value={filter.distance} onChange={(e) => set('distance', e.target.value)}>
            <option value="">{me ? 'Mọi nơi' : 'Cần vị trí'}</option>
            {[2, 10, 50, 200].map((km) => <option key={km} value={km}>Dưới {km} km</option>)}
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

      {error && <p role="alert" className="error mb-3">{error}</p>}
      <LotMap lots={lots} me={me} onOpen={open} />

      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {lots.map((lot) => (
          <li key={lot.id}>
            <Link to={`/khach/${lot.id}`} className="flex h-full items-center gap-4 rounded-2xl border border-line bg-panel p-4 text-fg shadow-sm hover:border-cyan">
              <div className="min-w-0 flex-1">
                <h2 className="my-0">{lot.name}</h2>
                {lot.address && <p className="flex gap-1 text-muted"><MapPin className="mt-0.5 size-4 shrink-0" aria-hidden />{lot.address}</p>}
                <p className="mt-1">{priceText(lot)}{Number.isFinite(lot.km) && ` · cách ${lot.km < 10 ? lot.km.toFixed(1) : Math.round(lot.km)} km`}</p>
                {known(lot) && isOld(lot) && <p className="text-xs text-warn">Số liệu có thể đã cũ</p>}
              </div>
              <div className="text-center">
                <p className={`text-4xl font-bold tabular-nums ${!known(lot) ? 'text-unknown' : lot.empty ? 'text-empty' : 'text-occupied'}`}>
                  {known(lot) ? lot.empty : '?'}
                </p>
                <p className="text-xs text-muted">{!known(lot) ? 'chưa có số liệu' : lot.empty ? `trống / ${lot.total}` : 'hết chỗ'}</p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
      {data && !lots.length && <p className="mt-4 text-muted">{data.length ? 'Không có bãi nào khớp bộ lọc.' : 'Chưa có bãi nào được công khai.'}</p>}
    </>
  )
}
