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
    <form className="card login" onSubmit={submit}>
      <h1>ParkVision AI</h1>
      <label>Tên đăng nhập<input name="username" autoComplete="username" required /></label>
      <label>Mật khẩu<input name="password" type="password" autoComplete="current-password" required /></label>
      {error && <p role="alert" className="error">{error}</p>}
      <button>Đăng nhập</button>
    </form>
  )
}
