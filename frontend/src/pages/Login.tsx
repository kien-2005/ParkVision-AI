import { ScanEye } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { api, send } from '../lib/api'
import type { Role, Session } from '../lib/auth'

export default function Login({ onLogin }: { onLogin: (session: Session) => void }) {
  const [error, setError] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const username = String(form.get('username'))
    try {
      const result = await api<{ token: string; role: Role }>(
        '/api/auth/login', send('POST', { username, password: form.get('password') }))
      onLogin({ ...result, username })
    } catch (e) {
      setError((e as Error).message)
    }
  }

  return (
    <div className="grid min-h-screen place-items-center bg-[radial-gradient(ellipse_at_top,#12305c_0%,transparent_60%)] p-4">
      <form className="grid w-full max-w-sm gap-4 rounded-2xl border border-line bg-panel/90 p-7 shadow-2xl shadow-black/40" onSubmit={submit}>
        <div className="grid justify-items-center gap-2 text-center">
          <span className="grid size-12 place-items-center rounded-xl bg-gradient-to-br from-cyan to-blue text-bg">
            <ScanEye className="size-7" aria-hidden />
          </span>
          <h1 className="mb-0">ParkVision AI</h1>
          <p className="text-muted">Giám sát và quản lý bãi đỗ xe thông minh</p>
        </div>
        <label className="grid gap-1.5 text-muted">Tên đăng nhập<input name="username" autoComplete="username" required /></label>
        <label className="grid gap-1.5 text-muted">Mật khẩu<input name="password" type="password" autoComplete="current-password" required /></label>
        {error && <p role="alert" className="error">{error}</p>}
        <button className="primary py-2.5">Đăng nhập</button>
        <a className="text-center" href="/public">Xem chỗ trống (không cần đăng nhập)</a>
      </form>
    </div>
  )
}
