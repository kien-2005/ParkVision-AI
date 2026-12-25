import { useState } from 'react'
import SlotCanvas from '../components/SlotCanvas'
import { api } from '../lib/api'
import { count, merge } from '../lib/slots'
import { STATUS_LABEL, type Camera, type Lot, type SlotConfig, type SlotStatus, type Status } from '../lib/types'
import { PageHeader } from '../components/ui'
import { usePolling } from '../lib/usePolling'
import { useSnapshot } from '../lib/useSnapshot'

export default function SlotMap() {
  const [lotChoice, setLot] = useState<number>()
  const [cameraChoice, setCamera] = useState<number>()
  const lists = usePolling(
    () => Promise.all([api<Lot[]>('/api/lots'), api<Camera[]>('/api/cameras')]), 30000, [])
  const [lots = [], cameras = []] = lists.data ?? []
  const lotId = lotChoice ?? lots[0]?.id
  const inLot = cameras.filter((c) => c.lotId === lotId)
  const cameraId = inLot.find((c) => c.id === cameraChoice)?.id ?? inLot[0]?.id

  const live = usePolling(async () => cameraId === undefined ? null : Promise.all([
    api<SlotConfig>(`/api/cameras/${cameraId}/slots`),
    api<Status>(`/api/status?lotId=${lotId}`),
  ]), 3000, [lotId, cameraId])
  const image = useSnapshot(cameraId)

  const error = live.error ?? lists.error
  const [config, status] = live.data ?? []
  const views = error ? [] : status?.slots ?? []
  const slots = config && cameraId !== undefined ? merge(config.slots, views, cameraId) : []
  const totals = count(views.filter((v) => v.cameraId === cameraId))

  return (
    <>
      <PageHeader title="Bãi đỗ" subtitle="Sơ đồ từng ô trên khung hình camera, cập nhật mỗi 3 giây" />
      <div className="row">
        <label>Bãi
          <select value={lotId ?? ''} onChange={(e) => setLot(Number(e.target.value))}>
            {lots.map((lot) => <option key={lot.id} value={lot.id}>{lot.name}</option>)}
          </select>
        </label>
        <label>Camera
          <select value={cameraId ?? ''} onChange={(e) => setCamera(Number(e.target.value))}>
            {inLot.map((camera) => <option key={camera.id} value={camera.id}>{camera.name}</option>)}
          </select>
        </label>
      </div>
      {error && <p role="alert" className="error">Mất kết nối: {error}</p>}
      <div className="legend">
        {(Object.keys(STATUS_LABEL) as SlotStatus[]).map((s) => (
          <span key={s}><i className={s} />{STATUS_LABEL[s]}
            {!error && `: ${totals[s.toLowerCase() as 'empty' | 'occupied' | 'unknown']}`}</span>
        ))}
      </div>
      {cameraId === undefined
        ? <p>Bãi này chưa có camera.</p>
        : <SlotCanvas image={image} slots={slots} />}
    </>
  )
}
