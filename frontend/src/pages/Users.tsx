import { api, send } from '../lib/api'
import type { Role } from '../lib/auth'
import { values } from '../lib/form'
import { useLoad } from '../lib/useLoad'

type User = { id: number; username: string; role: Role }

const ROLES: Role[] = ['ADMIN', 'STAFF', 'MANAGER']

export default function Users() {
  const { data, error, act } = useLoad(() => api<User[]>('/api/users'))

  const change = (user: User, body: object) => act(() => api(`/api/users/${user.id}`, send('PUT', body)))

  return (
    <>
      <h1>Tài khoản</h1>
      {error && <p role="alert" className="error">{error}</p>}
      <table>
        <thead><tr><th>Tên đăng nhập</th><th>Vai trò</th><th>Mật khẩu mới</th><th /></tr></thead>
        <tbody>
          {data?.map((user) => (
            <tr key={user.id}>
              <td>{user.username}</td>
              <td>
                <select aria-label={`Vai trò của ${user.username}`} value={user.role}
                  onChange={(e) => change(user, { role: e.target.value })}>
                  {ROLES.map((role) => <option key={role}>{role}</option>)}
                </select>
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
      <h2>Thêm tài khoản</h2>
      <form className="card row" onSubmit={async (e) => {
        const form = e.currentTarget
        const body = values(e)
        if (await act(() => api('/api/users', send('POST', body)))) form.reset()
      }}>
        <label>Tên đăng nhập<input name="username" autoComplete="off" required maxLength={50} /></label>
        <label>Mật khẩu (8–72 ký tự)
          <input name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={72} />
        </label>
        <label>Vai trò<select name="role" defaultValue="STAFF">{ROLES.map((r) => <option key={r}>{r}</option>)}</select></label>
        <button>Thêm</button>
      </form>
    </>
  )
}
