import { directions } from '../customer/lib'
import { sharedFacts, type SharedLot } from '../customer/shared'
import { api, send } from '../lib/api'
import { useLoad } from '../lib/useLoad'

type Row = SharedLot & { approved: boolean; username: string }

export default function SharedLots() {
  const { data, error, act } = useLoad(() => api<Row[]>('/api/shared-lots'))

  return (
    <>
      <h1>Bãi được chia sẻ</h1>
      <p className="text-muted">Kiểm tra vị trí và thông tin trước khi duyệt: bãi đã duyệt hiện cho mọi khách.</p>
      {error && <p role="alert" className="error">{error}</p>}
      {data && !data.length && <p>Chưa có ai chia sẻ bãi nào.</p>}
      <ul className="grid gap-3">
        {data?.map((lot) => (
          <li key={lot.id} className="card flex flex-wrap items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{lot.name} <span className="text-xs text-muted">{lot.approved ? 'Đang hiển thị' : 'Chờ duyệt'}</span></p>
              <p>{lot.address}</p>
              <p className="text-muted">{sharedFacts(lot)}</p>
              <p className="text-xs text-muted">Người gửi: {lot.username}</p>
            </div>
            <a href={directions([lot.latitude, lot.longitude])} target="_blank" rel="noreferrer">Xem trên bản đồ</a>
            {!lot.approved && (
              <button aria-label={`Duyệt ${lot.name}`} onClick={() => act(() => api(`/api/shared-lots/${lot.id}/approve`, send('POST')))}>Duyệt</button>
            )}
            <button className="danger" aria-label={`${lot.approved ? 'Gỡ' : 'Từ chối'} ${lot.name}`} onClick={() => {
              if (confirm(`${lot.approved ? 'Gỡ' : 'Từ chối và xoá'} bãi "${lot.name}"?`)) act(() => api(`/api/shared-lots/${lot.id}`, send('DELETE')))
            }}>{lot.approved ? 'Gỡ' : 'Từ chối'}</button>
          </li>
        ))}
      </ul>
    </>
  )
}
