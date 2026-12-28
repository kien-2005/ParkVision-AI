import { Car, CircleParking, Gauge, PauseCircle } from 'lucide-react'
import { useState } from 'react'
import CameraPicker, { AiOff } from '../components/CameraPicker'
import { Badge, PageHeader, StatCard } from '../components/ui'
import { duration, KIND_LABEL, STATE_LABEL, type VehicleState } from '../lib/ai'
import { useMonitor } from '../lib/monitor'

const TONE = { moving: 'cyan', stopped: 'amber', parked: 'slate' } as const

export default function Vehicles() {
  const m = useMonitor()
  const [state, setState] = useState('')
  const [kind, setKind] = useState('')
  const all = m.vehicles ?? []
  const off = m.serverId === undefined && (m.ai === null || (m.ai?.ok === false && !m.ai.loading))
  const rows = all.filter((v) => (!state || v.state === state) && (!kind || v.kind === kind))
  const count = (s: VehicleState) => all.filter((v) => v.state === s).length

  return (
    <>
      <PageHeader title="Xe theo dõi" subtitle="Các xe đang có trong khung hình của camera AI đang phân tích">
        <CameraPicker options={m.options} value={m.value} onChange={m.choose} />
      </PageHeader>
      {off && <AiOff />}
      {m.ai?.loading && <p className="text-muted">Đang chuyển camera…</p>}
      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Xe trong khung" value={all.length} icon={Car} />
        <StatCard label="Đang chạy" value={count('moving')} icon={Gauge} />
        <StatCard label="Đang dừng" value={count('stopped')} icon={PauseCircle} tone="text-warn" />
        <StatCard label="Đang đỗ" value={count('parked')} icon={CircleParking} tone="text-muted" />
      </div>
      <div className="row">
        <label>Trạng thái
          <select value={state} onChange={(e) => setState(e.target.value)}>
            <option value="">Tất cả</option>
            {Object.entries(STATE_LABEL).map(([v, label]) => <option key={v} value={v}>{label}</option>)}
          </select>
        </label>
        <label>Loại xe
          <select value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="">Tất cả</option>
            {Object.entries(KIND_LABEL).map(([v, label]) => <option key={v} value={v}>{label}</option>)}
          </select>
        </label>
      </div>
      <table>
        <thead><tr><th>ID</th><th>Loại xe</th><th>Trạng thái</th><th>Đứng yên</th><th>Đã theo dõi</th></tr></thead>
        <tbody>
          {rows.map((v) => (
            <tr key={v.id}>
              <td className="font-mono text-cyan">#{v.id}</td>
              <td>{KIND_LABEL[v.kind] ?? v.kind}</td>
              <td><Badge tone={TONE[v.state]} dot>{STATE_LABEL[v.state]}</Badge></td>
              <td>{v.state === 'moving' ? '—' : duration(v.still_s)}</td>
              <td className="text-muted">{duration(v.seen_s)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {m.vehicles && rows.length === 0 && <p className="mt-3 text-muted">Không có xe nào khớp bộ lọc.</p>}
      <p className="mt-3 text-xs text-muted">Xe đã rời khung hình: xem ở trang Lịch sử, mục Phương tiện.</p>
    </>
  )
}
