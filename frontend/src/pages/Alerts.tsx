import { useState } from 'react'
import { api } from '../lib/api'
import { formatTime } from '../lib/format'
import type { Alert, Camera } from '../lib/types'
import { usePolling } from '../lib/usePolling'

export default function Alerts() {
  const [openOnly, setOpenOnly] = useState(true)
  const { data, error } = usePolling(
    () => Promise.all([api<Alert[]>(`/api/alerts?open=${openOnly}`), api<Camera[]>('/api/cameras')]),
    3000, [openOnly])
  const [alerts = [], cameras = []] = data ?? []

  return (
    <>
      <h1>Cảnh báo</h1>
      <div className="row">
        <span><input id="open-only" type="checkbox" checked={openOnly} onChange={(e) => setOpenOnly(e.target.checked)} />
          <label htmlFor="open-only"> Chỉ hiện cảnh báo đang mở</label></span>
      </div>
      {error && <p role="alert" className="error">Mất kết nối: {error}</p>}
      <table>
        <thead><tr><th>Camera</th><th>Nội dung</th><th>Mở lúc</th><th>Đóng lúc</th></tr></thead>
        <tbody>
          {alerts.map((a) => (
            <tr key={a.id}>
              <td>{cameras.find((c) => c.id === a.cameraId)?.name}</td>
              <td>{a.message}</td>
              <td>{formatTime(a.openedAt)}</td>
              <td>{a.closedAt ? formatTime(a.closedAt) : 'Đang mở'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {data && alerts.length === 0 && <p>Không có cảnh báo.</p>}
    </>
  )
}
