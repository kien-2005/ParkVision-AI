import { useState } from 'react'
import { api, apiBlob } from '../lib/api'
import { formatTime, money, toIso, toLocalInput } from '../lib/format'
import { rangeError } from '../lib/report'
import { duration, KIND_LABEL } from '../lib/ai'
import type { Lot, Revenue, Traffic } from '../lib/types'
import { Download } from 'lucide-react'
import { FlowChart, KindChart, OccupancyChart } from '../components/charts'
import { Card, CardTitle, PageHeader } from '../components/ui'
import { usePolling } from '../lib/usePolling'

type Hour = { hour: string; occupancyRate: number }

export default function Reports() {
  const lots = usePolling(() => api<Lot[]>('/api/lots'), 30000, []).data ?? []
  const [lotChoice, setLot] = useState<number>()
  const [from, setFrom] = useState(() => toLocalInput(new Date(Date.now() - 24 * 3600 * 1000)))
  const [to, setTo] = useState(() => toLocalInput(new Date()))
  const [hours, setHours] = useState<Hour[]>()
  const [traffic, setTraffic] = useState<Traffic>()
  const [revenue, setRevenue] = useState<Revenue>()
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

  const show = () => run(async (url) => {
    // thêm một phút để không sót lượt vừa thu trong phút đang chọn
    const until = new Date(Date.parse(toIso(to)) + 60000).toISOString()
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
    setRevenue(await api<Revenue>(`/api/lots/${lotId}/revenue?from=${toIso(from)}&to=${until}&zone=${zone}`))
    setHours(await api<Hour[]>(url))
    setTraffic(await api<Traffic>(`/api/traffic?lotId=${lotId}&from=${toIso(from)}&to=${toIso(to)}`))
  })

  function save(blob: Blob, name: string) {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = name
    link.click()
    URL.revokeObjectURL(link.href)
  }

  function downloadTraffic() {
    const lines = ['gio,vao,ra', ...traffic!.hours.map((h) => `${h.hour},${h.in},${h.out}`),
      '', 'loai_xe,luot', ...traffic!.kinds.map((k) => `${KIND_LABEL[k.kind] ?? k.kind},${k.count}`),
      '', `so_xe_do,${traffic!.stops.count}`, `thoi_gian_do_trung_binh_giay,${Math.round(traffic!.stops.avgSeconds)}`]
    // BOM để Excel đọc đúng tiếng Việt
    save(new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv' }), 'traffic.csv')
  }

  const download = () => run(async (url) => save(await apiBlob(`${url}&format=csv`), 'occupancy.csv'))

  return (
    <>
      <PageHeader title="Phân tích & báo cáo" subtitle="Tỷ lệ lấp đầy theo giờ (tối đa 31 ngày) và lưu lượng xe" />
      <div className="row">
        <label>Bãi
          <select value={lotId ?? ''} onChange={(e) => { setLot(Number(e.target.value)); setHours(undefined); setTraffic(undefined); setRevenue(undefined) }}>
            {lots.map((lot) => <option key={lot.id} value={lot.id}>{lot.name}</option>)}
          </select>
        </label>
        <label>Từ<input type="datetime-local" max="9999-12-31T23:59" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label>Đến<input type="datetime-local" max="9999-12-31T23:59" value={to} onChange={(e) => setTo(e.target.value)} /></label>
        <button className="primary" onClick={show}>Xem báo cáo</button>
        <button className="flex items-center gap-2" onClick={download}><Download className="size-4" aria-hidden />Tải CSV</button>
        {[['24 giờ', 1], ['7 ngày', 7], ['30 ngày', 30]].map(([label, days]) => (
          <button key={label} onClick={() => {
            setFrom(toLocalInput(new Date(Date.now() - Number(days) * 24 * 3600 * 1000)))
            setTo(toLocalInput(new Date()))
          }}>{label}</button>
        ))}
      </div>
      {error && <p role="alert" className="error">{error}</p>}
      {revenue?.days && (
        <Card className="mb-4">
          <CardTitle>Doanh thu</CardTitle>
          <p className="mb-3"><strong className="text-3xl tabular-nums">{money(revenue.total)}</strong>
            <span className="text-muted"> từ {revenue.count} lượt xe đã ra</span></p>
          {revenue.days.length > 0 && (
            <table>
              <thead><tr><th>Ngày</th><th>Số lượt</th><th>Tiền thu</th></tr></thead>
              <tbody>
                {revenue.days.map((d) => <tr key={d.day}><td>{d.day}</td><td>{d.count}</td><td>{money(d.total)}</td></tr>)}
              </tbody>
            </table>
          )}
        </Card>
      )}
      {hours?.length === 0 && <p>Chưa có dữ liệu</p>}
      {!!hours?.length && (
        <>
          <Card className="mb-4">
            <CardTitle>Tỷ lệ lấp đầy</CardTitle>
            <OccupancyChart data={hours.map((h) => ({ time: formatTime(h.hour).slice(0, 5) + ' ' + formatTime(h.hour).slice(11, 16), percent: Math.round(h.occupancyRate * 100) }))} />
          </Card>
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
      {traffic?.hours && (
        <>
          <div className="mt-6 mb-3 flex flex-wrap items-center justify-between gap-3">
            <p>
              Xe đỗ từ 60 giây: <strong>{traffic.stops.count}</strong>
              {traffic.stops.count > 0 && <>, thời gian đỗ trung bình <strong>{duration(traffic.stops.avgSeconds)}</strong></>}
            </p>
            <button className="flex items-center gap-2" onClick={downloadTraffic}>
              <Download className="size-4" aria-hidden />Tải CSV lưu lượng
            </button>
          </div>
          <div className="grid gap-4 xl:grid-cols-3">
            <Card className="xl:col-span-2"><CardTitle>Lưu lượng xe vào ra</CardTitle><FlowChart hours={traffic.hours} /></Card>
            <Card><CardTitle>Loại phương tiện</CardTitle><KindChart kinds={traffic.kinds} /></Card>
          </div>
        </>
      )}
    </>
  )
}
