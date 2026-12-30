import { useEffect, useRef, useState, type ChangeEvent, type MouseEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import SceneEditor from '../components/SceneEditor'
import SlotCanvas from '../components/SlotCanvas'
import { api, send } from '../lib/api'
import { nextCode, removedCodes, toJpeg, toPercent } from '../lib/draw'
import type { Area, Camera, Point, SlotConfig, SlotShape } from '../lib/types'
import { useLeaveGuard } from '../lib/useLeaveGuard'
import { useSnapshot } from '../lib/useSnapshot'

/** origin là mã đã lưu của ô (lịch sử gắn với mã này); ô mới thì không có. */
type Row = SlotShape & { origin?: string }

export default function DrawSlots() {
  const cameraId = Number(useParams().id)
  const [camera, setCamera] = useState<Camera>()
  const [areas, setAreas] = useState<Area[]>([])
  const [areaId, setArea] = useState<number | null>(null)
  const [saved, setSaved] = useState<string[]>([])
  const [slots, setSlots] = useState<Row[]>()
  const [dirty, setDirty] = useState(false)
  const [points, setPoints] = useState<Point[]>([])
  const [redraw, setRedraw] = useState<number>() // vị trí ô đang vẽ lại
  const [video, setVideo] = useState<string>()
  const [picture, setPicture] = useState<{ blob: Blob; url: string }>() // ảnh nền mới, chưa lưu
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [tab, setTab] = useState<'slots' | 'scene'>('slots')
  const player = useRef<HTMLVideoElement>(null)
  const stored = useSnapshot(cameraId)

  useEffect(() => {
    if (tab !== 'slots') return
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
      setSlots(config.slots.map((s) => ({ ...s, origin: s.id })))
      setDirty(false)
      setPicture(undefined)
    }
    load().catch((e: Error) => setError(e.message))
  }, [cameraId, tab])

  useLeaveGuard(dirty || points.length > 0)

  function edited() {
    setDirty(true)
    setMessage('')
  }

  function change(next: Row[]) {
    setSlots(next)
    edited()
  }

  function show(blob: Blob) {
    setPicture({ blob, url: URL.createObjectURL(blob) })
    edited()
  }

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
    setMessage('')
    setPoints([...points, toPercent(event.clientX, event.clientY, event.currentTarget.getBoundingClientRect())])
  }

  function closeSlot() {
    if (!slots) return
    change(redraw === undefined
      ? [...slots, { id: nextCode([...saved, ...slots.map((s) => s.id)]), polygon: points }]
      : slots.map((s, i) => i === redraw ? { ...s, polygon: points } : s))
    setPoints([])
    setRedraw(undefined)
  }

  async function save() {
    if (!slots) return
    setError('')
    setMessage('')
    if (points.length || redraw !== undefined) {
      return setError('Còn hình đang vẽ dở: bấm "Đóng ô" hoặc "Huỷ hình đang vẽ" trước')
    }
    const codes = slots.map((s) => s.id.trim())
    if (codes.some((c) => !c)) return setError('Có ô chưa có mã')
    if (new Set(codes).size !== codes.length) return setError('Mã ô bị trùng')
    if (slots.length > 0 && !areas.some((a) => a.id === areaId)) return setError('Hãy chọn khu vực')
    const taken = codes.filter((code, i) => code !== slots[i].origin && saved.includes(code))
    if (taken.length) {
      return setError(`Mã ${taken.join(', ')} đang gắn với lịch sử của ô khác. Hãy dùng mã mới.`)
    }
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
      setSlots(slots.map((s, i) => ({ id: codes[i], polygon: s.polygon, origin: codes[i] })))
      setDirty(false)
      setMessage('Đã lưu. Khởi động lại AI service để dùng ô mới.')
    } catch (e) {
      setError((e as Error).message)
    }
  }

  const drawn = (slots ?? []).map((s) => ({ code: s.id, polygon: s.polygon, status: 'UNKNOWN' as const }))

  return (
    <>
      <h1>Vẽ trên camera: {camera?.name}</h1>
      <p><Link to="/manage">← Bãi & camera</Link></p>
      <div className="row">
        {([['slots', 'Ô đỗ'], ['scene', 'Vạch đếm & vùng cấm đỗ']] as const).map(([key, label]) => (
          <button key={key} data-leave aria-pressed={tab === key} className={tab === key ? 'primary' : ''}
            onClick={() => { setTab(key); setPoints([]); setRedraw(undefined) }}>{label}</button>
        ))}
      </div>
      {tab === 'scene' ? <SceneEditor cameraId={cameraId} /> : <>
      <div className="row">
        <label>Ảnh nền (ảnh hoặc video trên máy)<input type="file" accept="image/*,video/*" onChange={pickFile} /></label>
        <label>Khu vực
          <select value={areaId ?? ''} onChange={(e) => { setArea(Number(e.target.value) || null); edited() }}>
            <option value="">— chọn —</option>
            {areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </label>
        <button disabled={points.length < 3} onClick={closeSlot}>Đóng ô</button>
        <button disabled={!points.length} onClick={() => setPoints(points.slice(0, -1))}>Bỏ điểm cuối</button>
        <button disabled={!points.length && redraw === undefined}
          onClick={() => { setPoints([]); setRedraw(undefined) }}>Huỷ hình đang vẽ</button>
        <button disabled={!slots} onClick={save}>Lưu</button>
      </div>
      {video && (
        <div className="card">
          <video ref={player} src={video} controls muted style={{ width: '100%' }} />
          <button onClick={grabFrame}>Lấy khung đang xem</button>
        </div>
      )}
      {!picture && !stored && (
        <p className="text-muted">Chưa có ảnh nền. Camera mới sẽ có ảnh sau vài giây nếu chương trình đếm chỗ đang chạy và
          Nguồn video đúng (tệp trong thư mục videos/ hoặc địa chỉ rtsp/http).</p>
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
                  onChange={(e) => change(slots.map((s, j) => j === i ? { ...s, id: e.target.value } : s))} />
              </td>
              <td>
                <button onClick={() => { setRedraw(i); setPoints([]) }}>Vẽ lại</button>{' '}
                <button className="danger" aria-label={`Xoá ${slot.id}`}
                  onClick={() => { change(slots.filter((_, j) => j !== i)); setRedraw(undefined); setPoints([]) }}>
                  Xoá
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      </>}
    </>
  )
}
