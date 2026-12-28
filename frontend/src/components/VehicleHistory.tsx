import { useState } from 'react'
import { duration, KIND_LABEL, STATE_LABEL } from '../lib/ai'
import { api } from '../lib/api'
import { formatTime, isValidLocal, toIso } from '../lib/format'
import type { Camera, VehicleRecord } from '../lib/types'
import { usePolling } from '../lib/usePolling'
import { useSnapshot } from '../lib/useSnapshot'
import { Card, CardTitle } from './ui'

function Trail({ vehicle }: { vehicle: VehicleRecord }) {
  const image = useSnapshot(vehicle.cameraId)
  const trail = vehicle.trail ?? []
  const end = trail[trail.length - 1]
  return (
    <Card className="mb-4">
      <CardTitle>Quỹ đạo xe #{vehicle.trackId}</CardTitle>
      <div className="canvas">
        {image ? <img src={image} alt="Khung hình camera" /> : <div className="blank" />}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none">
          <polyline points={trail.map((p) => p.join(',')).join(' ')} fill="none" stroke="#22d3ee" strokeWidth={2}
            vectorEffect="non-scaling-stroke" />
        </svg>
        {end && <i className="point" style={{ left: `${end[0]}%`, top: `${end[1]}%` }} />}
      </div>
      <p className="mt-2 text-xs text-muted">Chấm vàng là vị trí cuối cùng AI thấy xe.</p>
    </Card>
  )
}

export default function VehicleHistory() {
  const [filter, setFilter] = useState({ cameraId: '', kind: '', from: '', to: '' })
  const [chosen, setChosen] = useState<VehicleRecord>()
  const [failed, setFailed] = useState('')
  const cameras = usePolling(() => api<Camera[]>('/api/cameras'), 30000, []).data ?? []

  const query = new URLSearchParams()
  if (filter.cameraId) query.set('cameraId', filter.cameraId)
  if (filter.kind) query.set('kind', filter.kind)
  if (isValidLocal(filter.from)) query.set('from', toIso(filter.from))
  if (isValidLocal(filter.to)) query.set('to', toIso(filter.to))
  const url = `/api/vehicles?${query}`
  const { data: rows, error } = usePolling(() => api<VehicleRecord[]>(url), 10000, [url])

  const set = (key: keyof typeof filter, value: string) => setFilter({ ...filter, [key]: value })
  const open = (id: number) => api<VehicleRecord>(`/api/vehicles/${id}`)
    .then((v) => { setChosen(v); setFailed('') }, (e: Error) => setFailed(e.message))

  return (
    <>
      <div className="row">
        <label>Camera
          <select value={filter.cameraId} onChange={(e) => set('cameraId', e.target.value)}>
            <option value="">Tất cả</option>
            {cameras.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <label>Loại xe
          <select value={filter.kind} onChange={(e) => set('kind', e.target.value)}>
            <option value="">Tất cả</option>
            {Object.entries(KIND_LABEL).map(([v, label]) => <option key={v} value={v}>{label}</option>)}
          </select>
        </label>
        <label>Từ<input type="datetime-local" max="9999-12-31T23:59" value={filter.from} onChange={(e) => set('from', e.target.value)} /></label>
        <label>Đến<input type="datetime-local" max="9999-12-31T23:59" value={filter.to} onChange={(e) => set('to', e.target.value)} /></label>
      </div>
      {(error || failed) && <p role="alert" className="error">{error || failed}</p>}
      {chosen && <Trail vehicle={chosen} />}
      <table>
        <thead><tr><th>Thấy cuối</th><th>Camera</th><th>ID</th><th>Loại</th><th>Trạng thái cuối</th><th>Dừng lâu nhất</th><th /></tr></thead>
        <tbody>
          {rows?.map((v) => (
            <tr key={v.id}>
              <td>{formatTime(v.lastSeen)}</td>
              <td>{cameras.find((c) => c.id === v.cameraId)?.name}</td>
              <td className="font-mono text-cyan">#{v.trackId}</td>
              <td>{KIND_LABEL[v.kind] ?? v.kind}</td>
              <td>{STATE_LABEL[v.state]}</td>
              <td>{duration(v.maxStillSeconds)}</td>
              <td><button aria-label={`Quỹ đạo xe #${v.trackId}`} onClick={() => open(v.id)}>Quỹ đạo</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows?.length === 0 && <p>Không có xe nào.</p>}
      {rows?.length === 200 && <p className="text-muted">Chỉ hiện 200 xe mới nhất, hãy thu hẹp bộ lọc.</p>}
    </>
  )
}
