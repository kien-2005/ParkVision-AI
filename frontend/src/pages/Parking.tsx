import { useState, type FormEvent } from 'react'
import { Card, CardTitle, PageHeader } from '../components/ui'
import { api, send } from '../lib/api'
import { getSession } from '../lib/auth'
import { formatTime, money } from '../lib/format'
import type { Lot, ParkingSession } from '../lib/types'
import { usePolling } from '../lib/usePolling'

export default function Parking() {
  const lots = usePolling(() => api<Lot[]>('/api/lots'), 30000, []).data
  const [picked, setLot] = useState<number>()
  const lotId = picked ?? lots?.[0]?.id
  const [plate, setPlate] = useState('')
  const [message, setMessage] = useState('')
  const [failed, setFailed] = useState('')
  const [version, setVersion] = useState(0)
  const canCancel = getSession()?.role !== 'STAFF'
  const { data: parked, error } = usePolling(
    () => (lotId ? api<ParkingSession[]>(`/api/lots/${lotId}/parking`) : Promise.resolve([])), 10000, [lotId, version])

  async function act(action: () => Promise<string>) {
    setFailed('')
    setMessage('')
    try {
      setMessage(await action())
      setVersion((v) => v + 1)
    } catch (e) {
      setFailed((e as Error).message)
    }
  }

  function enter(event: FormEvent) {
    event.preventDefault()
    act(async () => {
      const session = await api<ParkingSession>(`/api/lots/${lotId}/parking`, send('POST', { plate }))
      setPlate('')
      return `Đã ghi xe ${session.plate} vào.`
    })
  }

  const exit = (s: ParkingSession) => {
    if (!confirm(`Cho xe ${s.plate} ra?`)) return
    act(async () => {
      const done = await api<ParkingSession>(`/api/lots/${lotId}/parking/${s.id}/exit`, send('POST'))
      return `Xe ${done.plate} đã ra, thu ${money(done.fee)}.`
    })
  }

  const cancel = (s: ParkingSession) => {
    if (!confirm(`Huỷ lượt ghi nhầm của xe ${s.plate}? Lượt này sẽ không tính tiền.`)) return
    act(async () => {
      await api(`/api/lots/${lotId}/parking/${s.id}`, send('DELETE'))
      return `Đã huỷ lượt của xe ${s.plate}.`
    })
  }

  if (lots?.length === 0) return <p>Bạn chưa được giao bãi nào. Hãy nhờ quản trị viên giao bãi cho tài khoản này.</p>

  return (
    <>
      <PageHeader title="Xe vào/ra" subtitle="Ghi xe tại cổng và thu tiền khi xe ra">
        <label className="flex items-center gap-2 text-muted">Bãi
          <select value={lotId ?? ''} onChange={(e) => { setLot(Number(e.target.value)); setMessage(''); setFailed('') }}>
            {lots?.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
        </label>
      </PageHeader>
      <Card className="mb-4">
        <form className="flex flex-wrap items-end gap-3" onSubmit={enter}>
          <label className="grid gap-1.5 text-xs font-medium text-muted">Biển số
            <input className="text-lg uppercase" value={plate} onChange={(e) => setPlate(e.target.value)}
              required maxLength={20} autoComplete="off" />
          </label>
          <button className="primary" disabled={!lotId}>Xe vào</button>
        </form>
      </Card>
      {(failed || error) && <p role="alert" className="error mb-3">{failed || error}</p>}
      {message && <p role="status" className="mb-3 rounded-lg border border-empty/40 bg-empty/10 px-3 py-2 text-base">{message}</p>}
      <Card>
        <CardTitle>Đang gửi: {parked?.length ?? 0} xe</CardTitle>
        <table>
          <thead><tr><th>Biển số</th><th>Giờ vào</th><th>Người ghi</th><th>Tạm tính</th><th /></tr></thead>
          <tbody>
            {parked?.map((s) => (
              <tr key={s.id}>
                <td className="font-mono text-base">{s.plate}</td>
                <td>{formatTime(s.enteredAt)}</td>
                <td>{s.enteredBy}</td>
                <td>{money(s.fee)}</td>
                <td className="text-right">
                  <button aria-label={`Xe ra ${s.plate}`} onClick={() => exit(s)}>Xe ra</button>{' '}
                  {canCancel && <button className="danger" aria-label={`Huỷ ${s.plate}`} onClick={() => cancel(s)}>Huỷ</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  )
}
