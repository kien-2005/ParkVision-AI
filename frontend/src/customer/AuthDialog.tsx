import { useEffect, useState, type FormEvent } from 'react'
import { api, send } from '../lib/api'
import type { Role, Session } from '../lib/auth'
import { values } from '../lib/form'
import { readOffer } from '../components/VehicleFields'
import OwnerLotFields from './OwnerLotFields'

export type Mode = 'login' | 'signup'
type Props = { mode: Mode; onMode: (mode: Mode) => void; onClose: () => void; onLogin: (session: Session) => void }

const input = 'w-full rounded-xl! py-3! text-base'

function Password({ name, label, autoComplete }: { name: string; label: string; autoComplete: string }) {
  const [shown, setShown] = useState(false)
  return (
    <div className="relative">
      <label className="grid gap-1.5 font-semibold">{label}
        <input name={name} type={shown ? 'text' : 'password'} autoComplete={autoComplete} required className={`${input} pr-16!`} />
      </label>
      <button type="button" aria-label={`${shown ? 'Ẩn' : 'Hiện'} ${label.toLowerCase()}`} onClick={() => setShown(!shown)}
        className="absolute right-2 bottom-1.5 border-0! bg-transparent! text-xs font-semibold">{shown ? 'Ẩn' : 'Hiện'}</button>
    </div>
  )
}

/** Hộp đăng nhập / đăng ký trên trang khách. */
export default function AuthDialog({ mode, onMode, onClose, onLogin }: Props) {
  const [role, setRole] = useState<'DRIVER' | 'MANAGER'>('DRIVER')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [waiting, setWaiting] = useState(false)

  useEffect(() => {
    const escape = (event: KeyboardEvent) => event.key === 'Escape' && onClose()
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [onClose])

  async function login(username: string, password: string) {
    const result = await api<{ token: string; role: Role }>('/api/auth/login', send('POST', { username, password }))
    onLogin({ ...result, username })
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    const form = values(event) as Record<string, string>
    const data = new FormData(event.currentTarget)
    setError('')
    if (mode === 'signup') {
      if (form.password.length < 8) return setError('Mật khẩu cần ít nhất 8 ký tự.')
      if (form.password !== form.confirm) return setError('Hai mật khẩu không khớp.')
    }
    let lot
    if (mode === 'signup' && role === 'MANAGER') {
      const offer = readOffer(data)
      const cars = offer.carSlots ?? 0, motos = offer.motoSlots ?? 0
      if (cars + motos === 0) return setError('Hãy nhập số chỗ cho ô tô hoặc xe máy.')
      if (cars > 0 && offer.carOvernight == null && offer.carMonthly == null) return setError('Hãy nhập giá ô tô qua đêm hoặc theo tháng.')
      if (motos > 0 && offer.motoOvernight == null && offer.motoMonthly == null) return setError('Hãy nhập giá xe máy qua đêm hoặc theo tháng.')
      lot = {
        name: form.lotName, address: form.address,
        latitude: form.latitude ? Number(form.latitude) : null, longitude: form.longitude ? Number(form.longitude) : null,
        ...offer,
      }
    }
    setBusy(true)
    try {
      if (mode === 'login') return await login(form.username, form.password)
      await api<unknown>('/api/auth/register',
        send('POST', { role, fullName: form.fullName, email: form.email, password: form.password, lot }))
        .catch((e) => { if (!(e instanceof SyntaxError)) throw e }) // 201 không có nội dung
      if (role === 'MANAGER') return setWaiting(true)
      await login(form.email.trim().toLowerCase(), form.password)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const tab = (value: Mode, text: string) => (
    <button type="button" role="tab" aria-selected={mode === value} onClick={() => { onMode(value); setError(''); setWaiting(false) }}
      className={`flex-1 rounded-xl! border-0! py-3 font-semibold ${mode === value ? 'bg-panel! text-cyan shadow' : 'bg-transparent! text-muted'}`}>{text}</button>
  )
  const choice = (value: typeof role, text: string) => (
    <button type="button" aria-pressed={role === value} onClick={() => setRole(value)}
      className={`rounded-xl! py-3 font-semibold ${role === value ? 'primary' : ''}`}>{text}</button>
  )

  return (
    <div className="fixed inset-0 z-[2000] grid place-items-center bg-black/45 p-3 backdrop-blur-sm"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-labelledby="auth-title" className="max-h-[94dvh] w-full max-w-md overflow-y-auto rounded-3xl bg-panel p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <p className="text-xs font-bold uppercase text-cyan">ParkVision AI</p>
          <button type="button" className="border-0! font-semibold text-muted" onClick={onClose}>Đóng</button>
        </div>
        <h1 id="auth-title" className="my-2">{mode === 'login' ? 'Chào mừng bạn quay lại' : 'Tìm chỗ đỗ thật dễ dàng'}</h1>
        <p className="text-muted">{mode === 'login' ? 'Đăng nhập để tiếp tục.' : 'Tạo tài khoản để lưu bãi hay gửi, hoặc đưa bãi xe của bạn lên bản đồ.'}</p>
        <div role="tablist" className="my-4 flex gap-1 rounded-2xl bg-bg p-1">{tab('login', 'Đăng nhập')}{tab('signup', 'Đăng ký')}</div>

        {waiting ? (
          <p className="rounded-2xl bg-tint p-4 font-semibold">Đã gửi đăng ký. Tài khoản chủ bãi đang chờ admin duyệt, duyệt xong bạn đăng nhập được.</p>
        ) : (
          <form key={mode} className="grid gap-3.5" onSubmit={submit}>
            {mode === 'login' ? (
              <>
                <label className="grid gap-1.5 font-semibold">Email hoặc tên đăng nhập
                  <input name="username" autoComplete="username" required className={input} />
                </label>
                <Password name="password" label="Mật khẩu" autoComplete="current-password" />
              </>
            ) : (
              <>
                <fieldset className="rounded-2xl border border-line p-4">
                  <legend className="px-1 font-semibold">Bạn là ai?</legend>
                  <div className="grid grid-cols-2 gap-3">{choice('DRIVER', 'Tài xế')}{choice('MANAGER', 'Chủ bãi')}</div>
                  {role === 'MANAGER' && <p className="mt-2 text-xs text-muted">Tài khoản chủ bãi cần admin duyệt và gán bãi trước khi dùng.</p>}
                </fieldset>
                {role === 'MANAGER' && <OwnerLotFields />}
                <label className="grid gap-1.5 font-semibold">Họ và tên
                  <input name="fullName" autoComplete="name" required maxLength={100} placeholder="Nguyễn Văn A" className={input} />
                </label>
                <label className="grid gap-1.5 font-semibold">Email
                  <input name="email" type="email" autoComplete="email" required maxLength={100} placeholder="ten@email.com" className={input} />
                </label>
                <Password name="password" label="Mật khẩu" autoComplete="new-password" />
                <p className="-mt-2 text-xs text-muted">Từ 8 đến 72 ký tự.</p>
                <Password name="confirm" label="Xác nhận mật khẩu" autoComplete="new-password" />
              </>
            )}
            {error && <p role="alert" className="error">{error}</p>}
            <button className="primary rounded-xl! py-3 text-base font-semibold" disabled={busy}>
              {mode === 'login' ? 'Đăng nhập' : 'Tạo tài khoản'}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
