import { useState } from 'react'
import VehicleHistory from '../components/VehicleHistory'
import { api } from '../lib/api'
import { formatTime, isValidLocal, toIso } from '../lib/format'
import { STATUS_LABEL, type Camera, type HistoryRow, type Status } from '../lib/types'
import { PageHeader } from '../components/ui'
import { usePolling } from '../lib/usePolling'

export default function History() {
  const [tab, setTab] = useState<'slots' | 'vehicles'>('slots')
  return (
    <>
      <PageHeader title="Lịch sử" subtitle={tab === 'slots' ? 'Mỗi lần một ô đổi trạng thái' : 'Xe AI đã theo dõi'}>
        <div className="flex gap-2">
          {([['slots', 'Ô đỗ'], ['vehicles', 'Phương tiện']] as const).map(([key, label]) => (
            <button key={key} aria-pressed={tab === key} className={tab === key ? 'primary' : ''} onClick={() => setTab(key)}>{label}</button>
          ))}
        </div>
      </PageHeader>
      {tab === 'slots' ? <SlotHistory /> : <VehicleHistory />}
    </>
  )
}

function SlotHistory() {
  const [filter, setFilter] = useState({ slotId: '', from: '', to: '' })
  const [page, setPage] = useState(0)

  const slots = usePolling(
    () => Promise.all([api<Status>('/api/status'), api<Camera[]>('/api/cameras')]), 30000, [])
  const [status, cameras = []] = slots.data ?? []

  const query = new URLSearchParams({ page: String(page) })
  if (filter.slotId) query.set('slotId', filter.slotId)
  const badDate = [filter.from, filter.to].some((v) => v && !isValidLocal(v))
  if (isValidLocal(filter.from)) query.set('from', toIso(filter.from))
  if (isValidLocal(filter.to)) query.set('to', toIso(filter.to))
  const url = `/api/history?${query}`
  const history = usePolling(() => api<HistoryRow[]>(url), 10000, [url])
  const rows = history.data ?? []

  function change(key: keyof typeof filter, value: string) {
    setFilter({ ...filter, [key]: value })
    setPage(0)
  }

  return (
    <>
      <div className="row">
        <label>Ô
          <select value={filter.slotId} onChange={(e) => change('slotId', e.target.value)}>
            <option value="">Tất cả</option>
            {status?.slots.map((s) => (
              <option key={s.id} value={s.id}>{cameras.find((c) => c.id === s.cameraId)?.name} · {s.code}</option>
            ))}
          </select>
        </label>
        <label>Từ<input type="datetime-local" max="9999-12-31T23:59" value={filter.from} onChange={(e) => change('from', e.target.value)} /></label>
        <label>Đến<input type="datetime-local" max="9999-12-31T23:59" value={filter.to} onChange={(e) => change('to', e.target.value)} /></label>
      </div>
      {badDate && <p role="alert" className="error">Ngày không hợp lệ</p>}
      {history.error && <p role="alert" className="error">{history.error}</p>}
      <table>
        <thead><tr><th>Thời gian</th><th>Ô</th><th>Trạng thái</th></tr></thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              <td>{formatTime(row.at)}</td>
              <td>{cameras.find((c) => c.id === status?.slots.find((s) => s.id === row.slotId)?.cameraId)?.name} · {row.code}</td>
              <td>{STATUS_LABEL[row.status]}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {history.data && rows.length === 0 && <p>Không có dòng nào.</p>}
      <div className="row">
        <button disabled={page === 0} onClick={() => setPage(page - 1)}>Trước</button>
        <span>Trang {page + 1}</span>
        <button disabled={rows.length < 100} onClick={() => setPage(page + 1)}>Sau</button>
      </div>
    </>
  )
}
