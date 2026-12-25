import { useEffect, useRef, useState, type ChangeEvent, type MouseEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import SlotCanvas from '../components/SlotCanvas'
import { api, send } from '../lib/api'
import { nextCode, removedCodes, toJpeg, toPercent } from '../lib/draw'
import type { Area, Camera, Point, SlotConfig, SlotShape } from '../lib/types'
import { useSnapshot } from '../lib/useSnapshot'

export default function DrawSlots() {
  const cameraId = Number(useParams().id)
  const [camera, setCamera] = useState<Camera>()
  const [areas, setAreas] = useState<Area[]>([])
  const [areaId, setArea] = useState<number | null>(null)
  const [saved, setSaved] = useState<string[]>([])
  const [slots, setSlots] = useState<SlotShape[]>()
  const [points, setPoints] = useState<Point[]>([])
  const [redraw, setRedraw] = useState<number>() // vị trí ô đang vẽ lại
  const [video, setVideo] = useState<string>()
  const [picture, setPicture] = useState<{ blob: Blob; url: string }>() // ảnh nền mới, chưa lưu
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const player = useRef<HTMLVideoElement>(null)
  const stored = useSnapshot(cameraId)

  useEffect(() => {
    async function load() {
      const found = (await api<Camera[]>('/api/cameras')).find((c) => c.id === cameraId)
      if (!found) throw new Error(`Không có camera ${cameraId}`)
      const [lotAreas, config] = await Promise.all([
        api<Area[]>(`/api/lots/${found.lotId}/areas`),
        api<SlotConfig>(`/api/cameras/${cameraId}/slots`),
      ])
      setCamera(found)
      setAreas(lotAreas)
      setArea(config.areaId)
      setSaved(config.slots.map((s) => s.id))
      setSlots(config.slots)
    }
    load().catch((e: Error) => setError(e.message))
  }, [cameraId])

  const show = (blob: Blob) => setPicture({ blob, url: URL.createObjectURL(blob) })

  async function pickFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    setError('')
    if (file.type.startsWith('video/')) {
      setVideo(URL.createObjectURL(file)) // chỉ mở trên máy, không tải lên
      return
    }
    try {
      const image = await createImageBitmap(file)
      show(await toJpeg(image, image.width, image.height))
      setVideo(undefined)
    } catch {
      setError('Không đọc được ảnh này')
    }
  }

  async function grabFrame() {
    const element = player.current!
    if (!element.videoWidth) {
      setError('Trình duyệt không đọc được video này')
      return
    }
    show(await toJpeg(element, element.videoWidth, element.videoHeight))
    setVideo(undefined)
  }

  function addPoint(event: MouseEvent<HTMLDivElement>) {
    setPoints([...points, toPercent(event.clientX, event.clientY, event.currentTarget.getBoundingClientRect())])
  }

  function closeSlot() {
    if (!slots) return
    setSlots(redraw === undefined
      ? [...slots, { id: nextCode([...saved, ...slots.map((s) => s.id)]), polygon: points }]
      : slots.map((s, i) => i === redraw ? { ...s, polygon: points } : s))
    setPoints([])
    setRedraw(undefined)
  }

  async function save() {
    if (!slots) return
    setError('')
    setMessage('')
    const codes = slots.map((s) => s.id.trim())
    if (codes.some((c) => !c)) return setError('Có ô chưa có mã')
    if (new Set(codes).size !== codes.length) return setError('Mã ô bị trùng')
    if (slots.length > 0 && !areas.some((a) => a.id === areaId)) return setError('Hãy chọn khu vực')
    const gone = removedCodes(saved, codes)
    if (gone.length && !confirm(`Các ô ${gone.join(', ')} sẽ bị xoá cùng toàn bộ lịch sử. Vẫn lưu?`)) return
    try {
      if (picture) {
        await api(`/api/cameras/${cameraId}/snapshot`,
          { method: 'PUT', headers: { 'Content-Type': 'image/jpeg' }, body: picture.blob })
      }
      await api(`/api/cameras/${cameraId}/slots`,
        send('PUT', { areaId, slots: slots.map((s) => ({ id: s.id.trim(), polygon: s.polygon })) }))
      setSaved(codes)
      setMessage('Đã lưu')
    } catch (e) {
      setError((e as Error).message)
    }
  }

  const drawn = (slots ?? []).map((s) => ({ code: s.id, polygon: s.polygon, status: 'UNKNOWN' as const }))

  return (
    <>
      <h1>Vẽ ô: {camera?.name}</h1>
      <p><Link to="/manage">← Bãi & camera</Link></p>
      <div className="row">
        <label>Ảnh nền (ảnh hoặc video trên máy)<input type="file" accept="image/*,video/*" onChange={pickFile} /></label>
        <label>Khu vực
          <select value={areaId ?? ''} onChange={(e) => setArea(Number(e.target.value) || null)}>
            <option value="">— chọn —</option>
            {areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </label>
        <button disabled={points.length < 3} onClick={closeSlot}>Đóng ô</button>
        <button disabled={!points.length} onClick={() => setPoints(points.slice(0, -1))}>Bỏ điểm cuối</button>
        <button disabled={!slots} onClick={save}>Lưu</button>
      </div>
      {video && (
        <div className="card">
          <video ref={player} src={video} controls muted style={{ width: '100%' }} />
          <button onClick={grabFrame}>Lấy khung đang xem</button>
        </div>
      )}
      {error && <p role="alert" className="error">{error}</p>}
      {message && <p role="status">{message}</p>}
      <p>{redraw === undefined ? 'Bấm lên ảnh để đặt từng góc của ô mới' : `Đang vẽ lại ô ${slots?.[redraw]?.id}`},
        đủ 3 điểm thì bấm "Đóng ô".</p>
      <SlotCanvas image={picture?.url ?? stored} onClick={addPoint} points={points}
        slots={points.length ? [...drawn, { code: '', polygon: points, status: 'DRAFT' }] : drawn} />
      <table>
        <thead><tr><th>Mã ô</th><th /></tr></thead>
        <tbody>
          {slots?.map((slot, i) => (
            <tr key={i}>
              <td>
                <input aria-label={`Mã ô ${i + 1}`} value={slot.id} maxLength={20}
                  onChange={(e) => setSlots(slots.map((s, j) => j === i ? { ...s, id: e.target.value } : s))} />
              </td>
              <td>
                <button onClick={() => { setRedraw(i); setPoints([]) }}>Vẽ lại</button>{' '}
                <button className="danger" aria-label={`Xoá ${slot.id}`}
                  onClick={() => { setSlots(slots.filter((_, j) => j !== i)); setRedraw(undefined); setPoints([]) }}>
                  Xoá
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}
