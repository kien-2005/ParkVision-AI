import { useState } from 'react'
import { api } from '../lib/api'
import { count } from '../lib/slots'
import type { Alert, Area, Camera, Lot, Status } from '../lib/types'
import { usePolling } from '../lib/usePolling'

const percent = (rate: number) => `${Math.round(rate * 100)}%`

export default function Dashboard() {
  const [lotId, setLot] = useState<number>()
  const { data, error } = usePolling(async () => {
    const lots = await api<Lot[]>('/api/lots')
    const [status, alerts, cameras, areas] = await Promise.all([
      api<Status>(lotId ? `/api/status?lotId=${lotId}` : '/api/status'),
      api<Alert[]>('/api/alerts?open=true'),
      api<Camera[]>('/api/cameras'),
      Promise.all(lots.map((lot) => api<Area[]>(`/api/lots/${lot.id}/areas`))),
    ])
    return { lots, status, alerts, cameras, areas: areas.flat() }
  }, 3000, [lotId])

  const totals = count(data?.status.slots ?? [])
  const openAlerts = data?.alerts.filter((alert) =>
    !lotId || data.cameras.find((c) => c.id === alert.cameraId)?.lotId === lotId).length ?? 0
  const areas = data?.areas.filter((area) => !lotId || area.lotId === lotId) ?? []

  return (
    <>
      <h1>Dashboard</h1>
      <div className="row">
        <label>Bãi
          <select value={lotId ?? ''} onChange={(e) => setLot(Number(e.target.value) || undefined)}>
            <option value="">Tất cả</option>
            {data?.lots.map((lot) => <option key={lot.id} value={lot.id}>{lot.name}</option>)}
          </select>
        </label>
      </div>
      {error && <p role="alert" className="error">Mất kết nối: {error}. Số liệu bên dưới là số cũ.</p>}
      {data && (
        <div className={error ? 'stale' : undefined}>
          <div className="stats">
            <div className="card">Tổng số ô<b>{totals.total}</b></div>
            <div className="card">Trống<b>{totals.empty}</b></div>
            <div className="card">Có xe<b>{totals.occupied}</b></div>
            <div className="card">Không rõ<b>{totals.unknown}</b></div>
            <div className="card">Tỷ lệ lấp đầy<b>{percent(totals.rate)}</b></div>
            <div className="card">Cảnh báo đang mở<b>{openAlerts}</b></div>
          </div>
          <table>
            <thead><tr><th>Bãi</th><th>Khu vực</th><th>Tổng</th><th>Trống</th><th>Có xe</th><th>Lấp đầy</th></tr></thead>
            <tbody>
              {areas.map((area) => {
                const t = count(data.status.slots.filter((s) => s.areaId === area.id))
                return (
                  <tr key={area.id}>
                    <td>{data.lots.find((l) => l.id === area.lotId)?.name}</td><td>{area.name}</td>
                    <td>{t.total}</td><td>{t.empty}</td><td>{t.occupied}</td><td>{percent(t.rate)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
