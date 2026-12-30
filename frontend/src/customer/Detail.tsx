import { ArrowLeft, Navigation } from 'lucide-react'
import { Fragment, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../lib/api'
import type { PublicDetail, PublicSlot } from '../lib/types'
import { prices, VEHICLES } from '../lib/vehicles'
import { usePolling } from '../lib/usePolling'
import { directions, isOld, known, position, priceText, STATUS_TEXT, updatedText } from './lib'

/** Sơ đồ cắt sát vùng có ô để nhìn rõ trên điện thoại (toạ độ % trên khung 16:9). */
function Diagram({ slots, chosen, onChoose }: { slots: PublicSlot[]; chosen?: string; onChoose: (s: PublicSlot) => void }) {
  const xs = slots.flatMap((s) => s.polygon.map((p) => p[0])), ys = slots.flatMap((s) => s.polygon.map((p) => p[1]))
  const x = Math.min(...xs) - 1, y = Math.min(...ys) - 1
  const w = Math.max(...xs) - x + 1, h = Math.max(...ys) - y + 1
  return (
    <svg viewBox={`${x} ${y} ${w} ${h}`} preserveAspectRatio="none" style={{ aspectRatio: (w * 16) / (h * 9) }}
      className="mb-3 max-h-[70vh] w-full rounded-xl bg-slate-800">
      {slots.map((s) => (
        <polygon key={s.code} points={s.polygon.join(' ')} role="button" tabIndex={0} aria-label={`Ô ${s.code}: ${STATUS_TEXT[s.status]}`}
          className={`${s.status} cursor-pointer outline-none`} fillOpacity={chosen === s.code ? 1 : 0.7}
          style={{ stroke: chosen === s.code ? '#fff' : undefined, strokeWidth: chosen === s.code ? 3 : 1, vectorEffect: 'non-scaling-stroke' }}
          onClick={() => onChoose(s)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onChoose(s) } }} />
      ))}
    </svg>
  )
}

export default function Detail() {
  const { id } = useParams()
  const { data, error } = usePolling(() => api<PublicDetail>(`/api/public/lots/${id}`), 5000, [id])
  const [chosen, setChosen] = useState<{ camera: number; code: string }>()
  const back = <Link to="/khach" className="mb-3 inline-flex items-center gap-1"><ArrowLeft className="size-4" aria-hidden />Tất cả bãi xe</Link>

  if (!data) {
    return <>{back}{error ? <p role="alert" className="error">Không tải được bãi xe: {error}</p> : <p className="text-muted">Đang tải…</p>}</>
  }
  const { lot } = data
  const at = position(lot)
  const cameras = data.cameras.filter((c) => c.slots.length)
  const slot = chosen && cameras[chosen.camera]?.slots.find((s) => s.code === chosen.code)
  const count = (value: number) => (known(lot) ? value : '?')

  return (
    <>
      {back}
      {error && <p role="alert" className="error mb-3">Mất kết nối, số liệu đang dừng: {error}</p>}
      <h1 className="mb-1">{lot.name}</h1>
      {lot.address && <p className="mb-3 text-muted">{lot.address}</p>}
      {lot.hasImage && <img src={`/api/public/lots/${lot.id}/image`} alt={`Bãi xe ${lot.name}`} className="mb-4 max-h-80 w-full rounded-2xl object-cover" />}

      <dl className="mb-4 grid grid-cols-3 gap-2 text-center">
        {([['Còn trống', count(lot.empty), 'text-empty'], ['Đã có xe', count(lot.occupied), 'text-occupied'], ['Tổng số chỗ', lot.total, '']] as const)
          .map(([label, value, color]) => (
            <div key={label} className="rounded-2xl border border-line bg-panel p-3 shadow-sm">
              <dd className={`text-3xl font-bold tabular-nums ${color}`}>{value}</dd>
              <dt className="text-xs text-muted">{label}</dt>
            </div>
          ))}
      </dl>

      <dl className="mb-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-2xl border border-line bg-panel p-4">
        <dt className="text-muted">Giá gửi xe</dt><dd className="font-semibold">{priceText(lot)}</dd>
        {VEHICLES.filter(([kind]) => lot[`${kind}Slots`]).map(([kind, name]) => (
          <Fragment key={kind}>
            <dt className="text-muted">{name}</dt>
            <dd>{lot[`${kind}Slots`]} chỗ{prices(lot, kind) && ` · ${prices(lot, kind)}`}</dd>
          </Fragment>
        ))}
        <dt className="text-muted">Giờ hoạt động</dt><dd>{lot.openingHours || 'Chưa có'}</dd>
        <dt className="text-muted">Cập nhật lúc</dt>
        <dd>{updatedText(lot)}{known(lot) && isOld(lot) && <span className="block text-xs text-warn">Số liệu có thể đã cũ</span>}</dd>
      </dl>

      {at && (
        <a href={directions(at)} target="_blank" rel="noreferrer"
          className="mb-6 flex items-center justify-center gap-2 rounded-xl bg-cyan py-3 text-base font-semibold text-white">
          <Navigation className="size-5" aria-hidden />Chỉ đường
        </a>
      )}

      <h2>Sơ đồ vị trí đỗ</h2>
      <div className="legend">
        {Object.entries(STATUS_TEXT).map(([status, text]) => (
          <span key={status}><i className={status} />{text}{status === 'RESERVED' && ' (sắp có)'}</span>
        ))}
      </div>
      {cameras.length === 0 && <p className="text-muted">Bãi này chưa có sơ đồ.</p>}
      {cameras.map((c, i) => (
        <Diagram key={i} slots={c.slots} chosen={chosen?.camera === i ? chosen.code : undefined}
          onChoose={(s) => setChosen({ camera: i, code: s.code })} />
      ))}
      {slot
        ? <p role="status" className="rounded-xl border border-line bg-panel p-3 text-center text-base font-semibold">{slot.code}: {STATUS_TEXT[slot.status]}</p>
        : cameras.length > 0 && <p className="text-center text-muted">Bấm vào một ô để xem mã và trạng thái.</p>}
    </>
  )
}
