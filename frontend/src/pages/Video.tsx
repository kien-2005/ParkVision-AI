import { useState } from 'react'

// Tạm thời: lấy hình thẳng từ AI đang chạy trên cùng máy. Chặng 2 sẽ chuyển qua backend.
const STREAM = 'http://127.0.0.1:8000/stream'

export default function Video() {
  const [failed, setFailed] = useState(false)
  return (
    <>
      <h1>Video phân tích</h1>
      {failed
        ? <p role="alert">Không nhận được video. Hãy chạy <code>python service.py</code> trong ai-service rồi tải lại trang.</p>
        : <img src={STREAM} alt="Video phân tích" style={{ width: '100%' }} onError={() => setFailed(true)} />}
      <p>Khung xanh: đang chạy. Vàng: dừng. Xám: đỗ. Vạch vàng là vạch đếm.</p>
    </>
  )
}
