import { useState } from 'react'
import { type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import LotInfoForm from '../components/LotInfoForm'
import { api, send } from '../lib/api'
import { getSession } from '../lib/auth'
import { values } from '../lib/form'
import { formatTime } from '../lib/format'
import type { Area, Camera, Lot } from '../lib/types'
import { useLoad } from '../lib/useLoad'

export default function Manage() {
  const { data, error, act } = useLoad(async () => {
    const [lots, cameras] = await Promise.all([api<Lot[]>('/api/lots'), api<Camera[]>('/api/cameras')])
    const areas = await Promise.all(lots.map((lot) => api<Area[]>(`/api/lots/${lot.id}/areas`)))
    return { lots, cameras, areas: areas.flat() }
  })

  // tạo và xoá bãi là việc của Admin
  const admin = getSession()?.role !== 'MANAGER'
  const [opened, setOpened] = useState<Record<number, boolean>>({})

  const save = (method: string, path: string, extra: object = {}) =>
    async (event: FormEvent<HTMLFormElement>) => {
      const form = event.currentTarget
      const body: Record<string, unknown> = { ...values(event), ...extra }
      // ô đánh dấu bỏ trống không có trong FormData nên phải gửi rõ true/false
      const box = form.elements.namedItem('publicVisible') as HTMLInputElement | null
      if (box) body.publicVisible = box.checked
      if (await act(() => api(path, send(method, body))) && method === 'POST') form.reset()
    }

  function remove(path: string, question: string) {
    if (confirm(question)) act(() => api(path, send('DELETE')))
  }

  return (
    <>
      <h1>Bãi & camera</h1>
      {error && <p role="alert" className="error">{error}</p>}
      {data?.lots.map((lot) => (
        <section className="card" key={lot.id}>
          <form className="row" onSubmit={save('PUT', `/api/lots/${lot.id}`)}>
            <label>Tên bãi<input name="name" defaultValue={lot.name} required maxLength={100} /></label>
            <label>Địa chỉ<input name="address" defaultValue={lot.address ?? ''} maxLength={200} /></label>
            <label>Công khai cho khách<input type="checkbox" name="publicVisible" defaultChecked={!!lot.publicVisible} /></label>
            <button>Lưu</button>
            {admin && <button type="button" className="danger" aria-label={`Xoá bãi ${lot.name}`}
              onClick={() => remove(`/api/lots/${lot.id}`, `Xoá bãi "${lot.name}"?`)}>Xoá</button>}
          </form>
          {/* chỉ tải khi mở ra */}
          <details onToggle={(e) => e.currentTarget.open && setOpened((old) => ({ ...old, [lot.id]: true }))}>
            <summary className="mb-3 cursor-pointer text-cyan">Vị trí, giá, giờ mở cửa và ảnh cho khách</summary>
            {opened[lot.id] && <LotInfoForm lotId={lot.id} />}
          </details>

          <h2>Khu vực</h2>
          {data.areas.filter((a) => a.lotId === lot.id).map((area) => (
            <form className="row" key={area.id} onSubmit={save('PUT', `/api/areas/${area.id}`)}>
              <input name="name" aria-label="Tên khu vực" defaultValue={area.name} required maxLength={100} />
              <button>Lưu</button>
              <button type="button" className="danger"
                onClick={() => remove(`/api/areas/${area.id}`, `Xoá khu vực "${area.name}"?`)}>Xoá</button>
            </form>
          ))}
          <form className="row" onSubmit={save('POST', `/api/lots/${lot.id}/areas`)}>
            <input name="name" aria-label="Tên khu vực mới" placeholder="Khu vực mới" required maxLength={100} />
            <button>Thêm khu vực</button>
          </form>

          <h2>Camera</h2>
          {data.cameras.filter((c) => c.lotId === lot.id).map((camera) => (
            <form className="row" key={camera.id} onSubmit={save('PUT', `/api/cameras/${camera.id}`, { lotId: lot.id })}>
              <label>Tên (mã {camera.id})<input name="name" defaultValue={camera.name} required maxLength={100} /></label>
              <label>Nguồn video<input name="sourceUrl" defaultValue={camera.sourceUrl ?? ''} maxLength={500} /></label>
              <span>{camera.lastSeenAt ? `Tín hiệu cuối: ${formatTime(camera.lastSeenAt)}` : 'Chưa có tín hiệu'}</span>
              <Link to={`/cameras/${camera.id}/draw`}>Vẽ ô và vạch</Link>
              <button>Lưu</button>
              <button type="button" className="danger" onClick={() => remove(`/api/cameras/${camera.id}`,
                `Xoá camera "${camera.name}"? Sẽ mất toàn bộ ô và lịch sử của camera này.`)}>Xoá</button>
            </form>
          ))}
          <form className="row" onSubmit={save('POST', '/api/cameras', { lotId: lot.id })}>
            <input name="name" aria-label="Tên camera mới" placeholder="Camera mới" required maxLength={100} />
            <input name="sourceUrl" aria-label="Nguồn video mới" placeholder="rtsp://… hoặc videos/ten.mp4" maxLength={500} />
            <button>Thêm camera</button>
          </form>
        </section>
      ))}
      {admin && (
        <form className="card row" onSubmit={save('POST', '/api/lots')}>
          <input name="name" aria-label="Tên bãi mới" placeholder="Tên bãi mới" required maxLength={100} />
          <input name="address" aria-label="Địa chỉ bãi mới" placeholder="Địa chỉ" maxLength={200} />
          <button>Thêm bãi</button>
        </form>
      )}
    </>
  )
}
