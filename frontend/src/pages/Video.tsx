import { usePolling } from '../lib/usePolling'

// Tạm thời: lấy hình từ AI đang chạy trên cùng máy (qua proxy /ai). Chặng 2 sẽ chuyển qua backend.
async function healthy() {
  const response = await fetch('/ai/health', { signal: AbortSignal.timeout(4000) })
  return response.ok && (await response.json()).ok === true
}

export default function Video() {
  // img không báo lỗi khi luồng hình đứng lại, nên phải hỏi AI đều đặn
  const { data, error } = usePolling(healthy, 5000, [])
  return (
    <>
      <h1>Video phân tích</h1>
      {error || data === false
        ? <p role="alert">Không nhận được video. Hãy chạy <code>./.venv/Scripts/python service.py</code> trong ai-service, trang sẽ tự hiện lại.</p>
        : data
          ? <img src="/ai/stream" alt="Video phân tích" style={{ width: '100%' }} />
          : <p>Đang kết nối…</p>}
      <p>Khung xe xanh: đang chạy. Vàng: dừng. Xám: đỗ. Ô đỗ xanh lá: trống, đỏ: có xe. Vạch vàng là vạch đếm.</p>
    </>
  )
}
