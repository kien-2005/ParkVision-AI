import { useEffect, useState, type ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import Layout from './components/Layout'
import CustomerRoutes from './customer/CustomerRoutes'
import { canSee, clearSession, getSession, setSession, type Session } from './lib/auth'
import Alerts from './pages/Alerts'
import Dashboard from './pages/Dashboard'
import DrawSlots from './pages/DrawSlots'
import History from './pages/History'
import Login from './pages/Login'
import Manage from './pages/Manage'
import Parking from './pages/Parking'
import Reports from './pages/Reports'
import SharedLots from './pages/SharedLots'
import SlotMap from './pages/SlotMap'
import Users from './pages/Users'
import Vehicles from './pages/Vehicles'
import Video from './pages/Video'

const PAGES: { path: string; element: ReactNode }[] = [
  { path: '/', element: <Dashboard /> },
  { path: '/video', element: <Video /> },
  { path: '/vehicles', element: <Vehicles /> },
  { path: '/map', element: <SlotMap /> },
  { path: '/parking', element: <Parking /> },
  { path: '/history', element: <History /> },
  { path: '/alerts', element: <Alerts /> },
  { path: '/reports', element: <Reports /> },
  { path: '/manage', element: <Manage /> },
  { path: '/cameras/:id/draw', element: <DrawSlots /> },
  { path: '/users', element: <Users /> },
  { path: '/shared', element: <SharedLots /> },
]

function Pages({ pages }: { pages: typeof PAGES }) {
  const location = useLocation()
  return (
    // location cố định để trang cũ không đổi nội dung khi đang mờ dần
    <Routes location={location}>
      {pages.map((page) => <Route key={page.path} path={page.path} element={page.element} />)}
      {/* đường dẫn lạ hoặc không đủ quyền */}
      {pages.length > 0 && <Route path="*" element={<Navigate to={pages[0].path} replace />} />}
    </Routes>
  )
}

export default function App() {
  const [session, update] = useState<Session | null>(getSession)

  useEffect(() => {
    const expired = () => update(null)
    window.addEventListener('session-expired', expired)
    return () => window.removeEventListener('session-expired', expired)
  }, [])

  // trang khách mở được cả khi chưa đăng nhập
  if (session?.role === 'DRIVER' || /^\/(khach|public)(\/|$)/.test(window.location.pathname)) {
    return <BrowserRouter><CustomerRoutes /></BrowserRouter>
  }
  if (!session) {
    return <Login onLogin={(next) => { setSession(next); update(next) }} />
  }
  const pages = PAGES.filter((page) => canSee(session.role, page.path))
  return (
    <BrowserRouter>
      <Layout session={session} paths={pages.map((p) => p.path)} onLogout={() => { clearSession(); update(null) }}>
        <Pages pages={pages} />
      </Layout>
    </BrowserRouter>
  )
}
