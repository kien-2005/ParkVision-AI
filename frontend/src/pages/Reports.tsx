import { useState } from 'react'
import { api, apiBlob } from '../lib/api'
import { formatTime, toIso, toLocalInput } from '../lib/format'
import { rangeError } from '../lib/report'
import type { Lot } from '../lib/types'
import { usePolling } from '../lib/usePolling'

type Hour = { hour: string; occupancyRate: number }

export default function Reports() {
  const lots = usePolling(() => api<Lot[]>('/api/lots'), 30000, []).data ?? []
  const [lotChoice, setLot] = useState<number>()
  const [from, setFrom] = useState(() => toLocalInput(new Date(Date.now() - 24 * 3600 * 1000)))
  const [to, setTo] = useState(() => toLocalInput(new Date()))
  const [hours, setHours] = useState<Hour[]>()
  const [error, setError] = useState('')
  const lotId = lotChoice ?? lots[0]?.id

  async function run(action: (url: string) => Promise<void>) {
    const invalid = lotId === undefined ? 'Chưa có bãi' : rangeError(from, to)
    setError(invalid ?? '')
    if (invalid) return
    try {
      await action(`/api/reports/occupancy?lotId=${lotId}&from=${toIso(from)}&to=${toIso(to)}`)
    } catch (e) {
      setError((e as Error).message)
    }
  }

  const show = () => run(async (url) => setHours(await api<Hour[]>(url)))

  const download = () => run(async (url) => {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(await apiBlob(`${url}&format=csv`))
    link.download = 'occupancy.csv'
    link.click()
    URL.revokeObjectURL(link.href)
  })

  return (
    <>
      <h1>Báo cáo lấp đầy theo giờ</h1>
      <div className="row">
        <label>Bãi
          <select value={lotId ?? ''} onChange={(e) => { setLot(Number(e.target.value)); setHours(undefined) }}>
            {lots.map((lot) => <option key={lot.id} value={lot.id}>{lot.name}</option>)}
          </select>
        </label>
        <label>Từ<input type="datetime-local" max="9999-12-31T23:59" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label>Đến<input type="datetime-local" max="9999-12-31T23:59" value={to} onChange={(e) => setTo(e.target.value)} /></label>
        <button onClick={show}>Xem báo cáo</button>
        <button onClick={download}>Tải CSV</button>
      </div>
      {error && <p role="alert" className="error">{error}</p>}
      {hours?.length === 0 && <p>Chưa có dữ liệu</p>}
      {!!hours?.length && (
        <>
          <svg className="chart card" viewBox={`0 0 ${hours.length} 100`} preserveAspectRatio="none">
            {hours.map((h, i) => (
              <rect key={h.hour} x={i + 0.1} width={0.8} y={100 - h.occupancyRate * 100} height={h.occupancyRate * 100}>
                <title>{formatTime(h.hour)}: {Math.round(h.occupancyRate * 100)}%</title>
              </rect>
            ))}
          </svg>
          <table>
            <thead><tr><th>Giờ</th><th>Tỷ lệ lấp đầy</th></tr></thead>
            <tbody>
              {hours.map((h) => (
                <tr key={h.hour}><td>{formatTime(h.hour)}</td><td>{Math.round(h.occupancyRate * 100)}%</td></tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </>
  )
}
