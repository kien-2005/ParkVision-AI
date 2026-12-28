import { useEffect, useState, type MouseEvent } from 'react'
import { api, send } from '../lib/api'
import { toPercent } from '../lib/draw'
import type { Point, Scene, Zone } from '../lib/types'
import { useLeaveGuard } from '../lib/useLeaveGuard'
import { useSnapshot } from '../lib/useSnapshot'

const next = (prefix: string, items: { id: string }[]) =>
  `${prefix}${1 + Math.max(0, ...items.map((i) => Number(i.id.slice(prefix.length)) || 0))}`

/** Chữ "vào" đặt ở phía bên phải của đoạn a→b: xe đi sang phía đó được tính là vào. */
function inside(a: Point, b: Point): Point {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
  return [(a[0] + b[0]) / 2 - ((b[1] - a[1]) / length) * 4, (a[1] + b[1]) / 2 + ((b[0] - a[0]) / length) * 4]
}

export default function SceneEditor({ cameraId }: { cameraId: number }) {
  const image = useSnapshot(cameraId)
  const [scene, setScene] = useState<Scene>()
  const [mode, setMode] = useState<'line' | 'zone'>('line')
  const [points, setPoints] = useState<Point[]>([])
  const [dirty, setDirty] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  useLeaveGuard(dirty || points.length > 0)

  useEffect(() => {
    api<Scene>(`/api/cameras/${cameraId}/scene`).then(setScene, (e: Error) => setError(e.message))
  }, [cameraId])

  if (!scene) return error ? <p role="alert" className="error">{error}</p> : <p className="text-muted">Đang tải…</p>

  function change(value: Scene) {
    setScene(value)
    setDirty(true)
    setMessage('')
  }

  function addPoint(event: MouseEvent<HTMLDivElement>) {
    const all = [...points, toPercent(event.clientX, event.clientY, event.currentTarget.getBoundingClientRect())]
    if (mode === 'line' && all.length === 2) {
      setPoints([])
      change({ ...scene!, lines: [...scene!.lines, { id: next('L', scene!.lines), a: all[0], b: all[1] }] })
    } else {
      setPoints(all)
    }
  }

  function closeZone() {
    change({ ...scene!, zones: [...scene!.zones, { id: next('Z', scene!.zones), polygon: points } as Zone] })
    setPoints([])
  }

  async function save() {
    setError('')
    if (points.length) return setError('Còn hình đang vẽ dở: vẽ nốt hoặc bấm "Huỷ hình đang vẽ" trước')
    try {
      await api(`/api/cameras/${cameraId}/scene`, send('PUT', scene))
      setDirty(false)
      setMessage('Đã lưu. AI lấy vạch mới khi video quay lại từ đầu hoặc đổi camera.')
    } catch (e) {
      setError((e as Error).message)
    }
  }

  const label = (text: string, [x, y]: Point, key: string) => (
    <span key={key} className="slot-label" style={{ left: `${x}%`, top: `${y}%` }}>{text}</span>
  )

  return (
    <>
      <div className="row">
        <label>Đang vẽ
          <select value={mode} onChange={(e) => { setMode(e.target.value as 'line' | 'zone'); setPoints([]) }}>
            <option value="line">Vạch đếm (2 điểm)</option>
            <option value="zone">Vùng cấm đỗ</option>
          </select>
        </label>
        {mode === 'zone' && <button disabled={points.length < 3} onClick={closeZone}>Đóng vùng</button>}
        <button disabled={!points.length} onClick={() => setPoints([])}>Huỷ hình đang vẽ</button>
        <button onClick={save}>Lưu</button>
      </div>
      {error && <p role="alert" className="error">{error}</p>}
      {message && <p role="status">{message}</p>}
      <p>Bấm lên ảnh để đặt điểm. Xe đi về phía có chữ "vào" được tính là vào.</p>
      <div className="canvas" data-testid="canvas" onClick={addPoint}>
        {image ? <img src={image} alt="Khung hình camera" draggable={false} /> : <div className="blank" />}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none">
          {scene.zones.map((z) => <polygon key={z.id} className="OCCUPIED" points={z.polygon.join(' ')} />)}
          {scene.lines.map((l) => (
            <line key={l.id} x1={l.a[0]} y1={l.a[1]} x2={l.b[0]} y2={l.b[1]}
              stroke="#facc15" strokeWidth={2} vectorEffect="non-scaling-stroke" />
          ))}
          {points.length > 1 && <polygon className="DRAFT" points={points.join(' ')} />}
        </svg>
        {points.map(([x, y], i) => <i key={i} className="point" style={{ left: `${x}%`, top: `${y}%` }} />)}
        {scene.lines.map((l) => label(l.id, l.a, l.id))}
        {scene.lines.map((l) => label('vào', inside(l.a, l.b), `${l.id}-in`))}
        {scene.zones.map((z) => label(z.id, z.polygon[0], z.id))}
      </div>
      <table>
        <thead><tr><th>Mã</th><th>Loại</th><th /></tr></thead>
        <tbody>
          {scene.lines.map((l) => (
            <tr key={l.id}>
              <td>{l.id}</td><td>Vạch đếm</td>
              <td>
                <button onClick={() => change({ ...scene, lines: scene.lines.map((o) => o === l ? { ...l, a: l.b, b: l.a } : o) })}>
                  Đảo chiều
                </button>{' '}
                <button className="danger" aria-label={`Xoá ${l.id}`}
                  onClick={() => change({ ...scene, lines: scene.lines.filter((o) => o !== l) })}>Xoá</button>
              </td>
            </tr>
          ))}
          {scene.zones.map((z) => (
            <tr key={z.id}>
              <td>{z.id}</td><td>Vùng cấm đỗ</td>
              <td>
                <button className="danger" aria-label={`Xoá ${z.id}`}
                  onClick={() => change({ ...scene, zones: scene.zones.filter((o) => o !== z) })}>Xoá</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}
