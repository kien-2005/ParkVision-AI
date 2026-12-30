import type { FormEvent } from 'react'
import { api, send } from '../lib/api'
import { getSession, type Role } from '../lib/auth'
import { values } from '../lib/form'
import type { Lot } from '../lib/types'
import { prices, VEHICLES, type VehicleOffer } from '../lib/vehicles'
import { useLoad } from '../lib/useLoad'

type User = { id: number; username: string; role: Role; lotIds?: number[]; fullName?: string | null; approved?: boolean; application?: (VehicleOffer & { name: string; address: string }) | null }

const ROLE_LABEL: Record<Role, string> = { ADMIN: 'ADMIN', MANAGER: 'MANAGER', STAFF: 'STAFF', DRIVER: 'DRIVER' }

export default function Users() {
  // chủ bãi chỉ quản lý nhân viên của bãi mình
  const owner = getSession()?.role === 'MANAGER'
  const roles: Role[] = owner ? ['STAFF'] : ['ADMIN', 'STAFF', 'MANAGER', 'DRIVER']
  const { data, error, act } = useLoad(async () => {
    const [users, lots] = await Promise.all([
      api<User[]>('/api/users'),
      api<Lot[]>('/api/lots').catch(() => [] as Lot[]),
    ])
    return { users, lots }
  })

  const change = (user: User, body: object) => act(() => api(`/api/users/${user.id}`, send('PUT', body)))

  function toggle(user: User, lot: number, on: boolean) {
    const mine = user.lotIds ?? []
    change(user, { lotIds: on ? [...mine, lot] : mine.filter((id) => id !== lot) })
  }

  async function create(event: FormEvent<HTMLFormElement>) {
    const form = event.currentTarget
    const body = values(event)
    delete body.lot
    const lotIds = new FormData(form).getAll('lot').map(Number)
    if (await act(() => api('/api/users', send('POST', { ...body, lotIds })))) form.reset()
  }

  return (
    <>
      <h1>{owner ? 'Nhân viên' : 'Tài khoản'}</h1>
      {error && <p role="alert" className="error">{error}</p>}
      <table>
        <thead><tr><th>Tên đăng nhập</th><th>Vai trò</th><th>Bãi được giao</th><th>Mật khẩu mới</th><th /></tr></thead>
        <tbody>
          {[...(data?.users ?? [])].sort((a, b) => Number(a.approved ?? true) - Number(b.approved ?? true)).map((user) => (
            <tr key={user.id}>
              <td>
                {user.username}
                {user.fullName && <p className="text-xs text-muted">{user.fullName}</p>}
                {user.application && (
                  <div className="mt-1 text-xs">
                    <p>{user.application.name} · {user.application.address}</p>
                    {VEHICLES.filter(([kind]) => user.application![`${kind}Slots`]).map(([kind, name]) => (
                      <p key={kind} className="text-muted">{user.application![`${kind}Slots`]} {name.toLowerCase()} · {prices(user.application!, kind)}</p>
                    ))}
                  </div>
                )}
                {user.approved === false && (
                  <p className="mt-1 flex items-center gap-2 text-xs">
                    <span className="font-semibold">Chờ duyệt</span>
                    <button aria-label={`Duyệt ${user.username}`} onClick={() => change(user, { approved: true })}>Duyệt</button>
                  </p>
                )}
              </td>
              <td>
                <select aria-label={`Vai trò của ${user.username}`} value={user.role}
                  onChange={(e) => change(user, { role: e.target.value })}>
                  {roles.map((role) => <option key={role} value={role}>{ROLE_LABEL[role]}</option>)}
                </select>
              </td>
              <td>
                {user.role === 'ADMIN' ? 'Tất cả' : user.role === 'DRIVER' ? '—' : data?.lots.map((lot) => (
                  <label key={lot.id} className="mr-3 inline-flex items-center gap-1 whitespace-nowrap">
                    <input type="checkbox" checked={user.lotIds?.includes(lot.id) ?? false}
                      onChange={(e) => toggle(user, lot.id, e.target.checked)} />{lot.name}
                  </label>
                ))}
              </td>
              <td>
                <form onSubmit={async (e) => {
                  const form = e.currentTarget
                  const { password } = values(e)
                  if (await change(user, { password })) form.reset()
                }}>
                  <input name="password" type="password" autoComplete="new-password" minLength={8} maxLength={72}
                    required aria-label={`Mật khẩu mới của ${user.username}`} /> <button>Đặt lại</button>
                </form>
              </td>
              <td>
                <button className="danger" aria-label={`Xoá ${user.username}`} onClick={() => {
                  if (confirm(`Xoá tài khoản "${user.username}"?`)) act(() => api(`/api/users/${user.id}`, send('DELETE')))
                }}>Xoá</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <h2>{owner ? 'Thêm nhân viên' : 'Thêm tài khoản'}</h2>
      <form className="card row" onSubmit={create}>
        <label>Tên đăng nhập<input name="username" autoComplete="off" required maxLength={50} /></label>
        <label>Mật khẩu (8–72 ký tự)
          <input name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={72} />
        </label>
        <label>Vai trò<select name="role" defaultValue="STAFF">{roles.map((r) => <option key={r}>{r}</option>)}</select></label>
        <fieldset className="flex flex-wrap items-center gap-3">
          <legend className="text-xs font-medium text-muted">Bãi được giao</legend>
          {data?.lots.map((lot) => (
            <label key={lot.id} className="flex! items-center gap-1">
              <input type="checkbox" name="lot" value={lot.id} />{lot.name}
            </label>
          ))}
        </fieldset>
        <button>Thêm</button>
      </form>
    </>
  )
}
