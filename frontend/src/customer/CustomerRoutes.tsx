import { CarFront, MapPinPlus } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { clearSession, getSession, setSession, type Session } from '../lib/auth'
import AuthDialog, { type Mode } from './AuthDialog'
import Chatbot from './Chatbot'
import './customer.css'
import Detail from './Detail'
import Home from './Home'
import Share from './Share'

/** Website cho khách: giao diện sáng, không cần đăng nhập, không có video. */
export default function CustomerRoutes() {
  const path = useLocation().pathname
  const home = path === '/khach'
  const sharing = path === '/khach/chia-se'
  const [session, update] = useState<Session | null>(getSession)
  const [dialog, setDialog] = useState<Mode | null>(null)
  const close = useCallback(() => setDialog(null), [])

  useEffect(() => {
    const expired = () => update(null)
    window.addEventListener('session-expired', expired)
    return () => window.removeEventListener('session-expired', expired)
  }, [])

  function login(next: Session) {
    setSession(next)
    if (next.role !== 'DRIVER') return window.location.assign('/') // người quản lý sang trang quản trị
    update(next)
    setDialog(null)
  }
  return (
    <div className="customer min-h-screen bg-bg text-fg">
      <nav className="flex h-18 items-center gap-3 border-b border-line bg-panel px-4">
        <Link to="/khach" className="flex items-center gap-3 text-fg">
          <span className="grid size-11 place-items-center rounded-2xl bg-panel text-cyan shadow-md"><CarFront className="size-6" aria-hidden /></span>
          <span className="leading-tight max-[400px]:hidden">
            <span className="block text-xl font-bold text-cyan">ParkVision AI</span>
            <span className="hidden text-xs font-semibold uppercase text-muted sm:block">Tìm chỗ đỗ, xem chỗ trống</span>
          </span>
        </Link>
        <div className="mx-auto hidden rounded-full border border-line p-1.5 shadow-sm sm:block">
          <Link to="/khach" className={`inline-block rounded-full px-5 py-1.5 font-semibold ${home ? 'bg-tint text-cyan' : 'text-fg'}`}>Tìm bãi</Link>
          <Link to="/khach/chia-se" className={`inline-block rounded-full px-5 py-1.5 font-semibold ${sharing ? 'bg-tint text-cyan' : 'text-fg'}`}>Chia sẻ bãi đỗ</Link>
        </div>
        <div className="ml-auto flex items-center gap-2 sm:ml-0">
          <Link to="/khach/chia-se" aria-label="Chia sẻ bãi đỗ" className="rounded-full border border-line p-2 sm:hidden"><MapPinPlus className="size-5" aria-hidden /></Link>
          {session?.role === 'DRIVER' ? (
            <>
              <span className="hidden max-w-48 truncate text-muted md:block">{session.username}</span>
              <button className="rounded-full! px-4! py-2 font-semibold" onClick={() => { clearSession(); update(null) }}>Đăng xuất</button>
            </>
          ) : session ? (
            <a href="/" className="rounded-full border border-cyan px-5 py-2 font-semibold">Quản trị</a>
          ) : (
            <>
              <button className="rounded-full! border-cyan! px-3! py-2 font-semibold text-cyan sm:px-5!" onClick={() => setDialog('login')}>Đăng nhập</button>
              <button className="primary rounded-full! px-3! py-2 font-semibold sm:px-5!" onClick={() => setDialog('signup')}>Đăng ký</button>
            </>
          )}
        </div>
      </nav>
      <Routes>
        <Route path="/khach" element={<Home driver={session?.role === 'DRIVER'} />} />
        <Route path="/khach/chia-se" element={<Share signedIn={!!session} onLogin={() => setDialog('login')} />} />
        <Route path="/khach/:id" element={<main className="mx-auto max-w-3xl p-4"><Detail /></main>} />
        <Route path="*" element={<Navigate to="/khach" replace />} />
      </Routes>
      <Chatbot />
      {dialog && <AuthDialog mode={dialog} onMode={setDialog} onClose={close} onLogin={login} />}
    </div>
  )
}
