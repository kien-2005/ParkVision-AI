import { usePolling } from '../lib/usePolling'

// Tạm thời: lấy hình từ AI đang chạy trên cùng máy (qua proxy /ai). Chặng 2 sẽ chuyển qua backend.
type Camera = { id: string; name: string }
type Health = { ok: boolean; loading: boolean; camera: string }

async function ask<T>(url: string): Promise<T> {
  const response = await fetch(url, { signal: AbortSignal.timeout(4000) })
  if (!response.ok) throw new Error(`${response.status}`)
  return response.json()
}

async function load() {
  const [health, list] = await Promise.all([
    ask<Health>('/ai/health'),
    ask<{ cameras: Camera[] }>('/ai/cameras'),
  ])
  return { ...health, cameras: list.cameras }
}

export default function Video() {
  // img không báo lỗi khi luồng hình đứng lại, nên phải hỏi AI đều đặn
  const { data, error } = usePolling(load, 2000, [])
  const select = (id: string) => fetch(`/ai/cameras/${id}/select`, { method: 'POST' })
  return (
    <>
      <h1>Video phân tích</h1>
      {data && (
        <label>Camera{' '}
          {/* key: khi AI đã đổi camera thì ô chọn theo AI */}
          <select key={data.camera} defaultValue={data.camera} onChange={(e) => select(e.target.value)}>
            {data.cameras.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
      )}
      {!error && data?.loading
        ? <p>Đang chuyển camera…</p>
        : error || data?.ok === false
          ? <p role="alert">Không nhận được video. Hãy chạy <code>./.venv/Scripts/python service.py</code> trong ai-service, trang sẽ tự hiện lại.</p>
          : data
            ? <img src={`/ai/stream?camera=${data.camera}`} alt="Video phân tích" style={{ width: '100%' }} />
            : <p>Đang kết nối…</p>}
      <p>Khung xe xanh: đang chạy. Vàng: dừng. Xám: đỗ. Ô đỗ xanh lá: trống, đỏ: có xe. Vạch vàng là vạch đếm.</p>
    </>
  )
}
