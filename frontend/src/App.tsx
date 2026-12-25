import { useEffect, useState, type ReactNode } from 'react'
import { BrowserRouter, Navigate, NavLink, Route, Routes } from 'react-router-dom'
import { canSee, clearSession, getSession, setSession, type Session } from './lib/auth'
import Alerts from './pages/Alerts'
import Dashboard from './pages/Dashboard'
import DrawSlots from './pages/DrawSlots'
import History from './pages/History'
import Manage from './pages/Manage'
import Users from './pages/Users'
import Reports from './pages/Reports'
import Login from './pages/Login'
import SlotMap from './pages/SlotMap'
import Video from './pages/Video'

type Page = { path: string; label?: string; element: ReactNode }

const PAGES: Page[] = [
  { path: '/', label: 'Dashboard', element: <Dashboard /> },
  { path: '/video', label: 'Video', element: <Video /> },
  { path: '/map', label: 'Sơ đồ ô', element: <SlotMap /> },
  { path: '/history', label: 'Lịch sử', element: <History /> },
  { path: '/alerts', label: 'Cảnh báo', element: <Alerts /> },
  { path: '/reports', label: 'Báo cáo', element: <Reports /> },
  { path: '/manage', label: 'Bãi & camera', element: <Manage /> },
  { path: '/cameras/:id/draw', element: <DrawSlots /> },
  { path: '/users', label: 'Tài khoản', element: <Users /> },
]

export default function App() {
  const [session, update] = useState<Session | null>(getSession)

  useEffect(() => {
    const expired = () => update(null)
    window.addEventListener('session-expired', expired)
    return () => window.removeEventListener('session-expired', expired)
  }, [])

  if (!session) {
    return <Login onLogin={(next) => { setSession(next); update(next) }} />
  }
  const pages = PAGES.filter((page) => canSee(session.role, page.path))
  return (
    <BrowserRouter>
      <nav>
        <strong>ParkVision AI</strong>
        {pages.map((page) => page.label && <NavLink key={page.path} to={page.path} end>{page.label}</NavLink>)}
        <span className="spacer" />
        <span>{session.username} ({session.role})</span>
        <button data-leave onClick={() => { clearSession(); update(null) }}>Đăng xuất</button>
      </nav>
      <main>
        <Routes>
          {pages.map((page) => <Route key={page.path} path={page.path} element={page.element} />)}
          {/* đường dẫn lạ hoặc không đủ quyền */}
          {pages.length > 0 && <Route path="*" element={<Navigate to={pages[0].path} replace />} />}
        </Routes>
      </main>
    </BrowserRouter>
  )
}
