import { useState } from 'react'
import { api } from '../lib/api'
import { count } from '../lib/slots'
import type { Alert, Area, Camera, Lot, Status, Traffic } from '../lib/types'
import { Activity, ArrowDownToLine, ArrowUpFromLine, Car, CircleCheck, CircleParking, CircleHelp, TriangleAlert } from 'lucide-react'
import { FlowChart, KindChart } from '../components/charts'
import { Card, CardTitle, PageHeader, StatCard } from '../components/ui'
import { useMonitor } from '../lib/monitor'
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

  const m = useMonitor()
  const flow = Object.values(m.totals ?? {}).reduce((sum, t) => ({ in: sum.in + t.in, out: sum.out + t.out }), { in: 0, out: 0 })
  const source = m.vehicles ? `Camera ${m.name}` : 'Chưa nhận được số liệu'
  const traffic = usePolling(() => {
    const query = new URLSearchParams({ from: new Date(Date.now() - 24 * 3600 * 1000).toISOString(), to: new Date(Date.now() + 60000).toISOString() })
    if (lotId) query.set('lotId', String(lotId))
    return api<Traffic>(`/api/traffic?${query}`)
  }, 15000, [lotId]).data
  const totals = count(data?.status.slots ?? [])
  const openAlerts = data?.alerts.filter((alert) =>
    !lotId || data.cameras.find((c) => c.id === alert.cameraId)?.lotId === lotId).length ?? 0
  const areas = data?.areas.filter((area) => !lotId || area.lotId === lotId) ?? []

  return (
    <>
      <PageHeader title="Dashboard" subtitle="Tổng quan bãi đỗ xe theo thời gian thực">
        <label className="flex items-center gap-2 text-muted">Bãi
          <select value={lotId ?? ''} onChange={(e) => setLot(Number(e.target.value) || undefined)}>
            <option value="">Tất cả</option>
            {data?.lots.map((lot) => <option key={lot.id} value={lot.id}>{lot.name}</option>)}
          </select>
        </label>
      </PageHeader>
      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Xe đang thấy" value={m.vehicles?.length ?? '—'} hint={source} icon={Car} />
        <StatCard label="Xe qua vạch (vào)" value={m.totals ? flow.in : '—'} hint={source} icon={ArrowDownToLine} tone="text-flow-in" />
        <StatCard label="Xe qua vạch (ra)" value={m.totals ? flow.out : '—'} hint={source} icon={ArrowUpFromLine} tone="text-flow-out" />
        <StatCard label="Cảnh báo đang mở" value={data ? openAlerts : '—'} icon={TriangleAlert} tone="text-warn" />
      </div>
      {error && <p role="alert" className="error">Mất kết nối: {error}. Số liệu bên dưới là số cũ.</p>}
      {data && (
        <div className={error ? 'stale' : undefined}>
          <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Tổng số ô" value={totals.total} hint={totals.unknown ? `${totals.unknown} ô không rõ` : undefined}
              icon={totals.unknown ? CircleHelp : CircleParking} />
            <StatCard label="Ô đang có xe" value={totals.occupied} icon={Car} tone="text-occupied" />
            <StatCard label="Ô còn trống" value={totals.empty} icon={CircleCheck} tone="text-empty" />
            <StatCard label="Tỷ lệ lấp đầy" value={percent(totals.rate)} icon={Activity} hint={
              <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-panel2">
                <span className="block h-full rounded-full bg-gradient-to-r from-cyan to-blue" style={{ width: percent(totals.rate) }} />
              </span>} />
          </div>
          <div className="mb-4 grid gap-4 xl:grid-cols-3">
            <Card className="xl:col-span-2">
              <CardTitle>Lưu lượng xe vào ra, 24 giờ qua</CardTitle>
              <FlowChart hours={traffic?.hours} />
            </Card>
            <Card>
              <CardTitle>Loại phương tiện, 24 giờ qua</CardTitle>
              <KindChart kinds={traffic?.kinds} />
            </Card>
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
