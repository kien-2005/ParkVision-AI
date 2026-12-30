import { AnimatePresence, MotionConfig, motion } from 'framer-motion'
import {
  Bell, ChartColumn, Cctv, Car, History, LayoutDashboard, LogOut, MapPinPlus, ScanEye, Settings, SquareParking, Ticket, TriangleAlert,
  type LucideIcon,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { api } from '../lib/api'
import type { Session } from '../lib/auth'
import type { Alert } from '../lib/types'
import { usePolling } from '../lib/usePolling'
import { Badge, cn } from './ui'

export const NAV: { path: string; label: string; icon: LucideIcon }[] = [
  { path: '/', label: 'Dashboard', icon: LayoutDashboard },
  { path: '/video', label: 'Camera trực tiếp', icon: Cctv },
  { path: '/vehicles', label: 'Xe theo dõi', icon: Car },
  { path: '/map', label: 'Bãi đỗ', icon: SquareParking },
  { path: '/parking', label: 'Xe vào/ra', icon: Ticket },
  { path: '/reports', label: 'Báo cáo', icon: ChartColumn },
  { path: '/alerts', label: 'Cảnh báo', icon: TriangleAlert },
  { path: '/history', label: 'Lịch sử', icon: History },
  { path: '/shared', label: 'Bãi được chia sẻ', icon: MapPinPlus },
  { path: '/manage', label: 'Cài đặt', icon: Settings },
]

const inSettings = (path: string) => ['/manage', '/users', '/cameras'].some((p) => path.startsWith(p))

async function systemState() {
  const [alerts, ai] = await Promise.all([
    api<Alert[]>('/api/alerts?open=true').then((list) => list.length, () => null),
    fetch('/ai/health', { signal: AbortSignal.timeout(4000) })
      .then(async (r) => r.ok && (await r.json()).ok === true).catch(() => false),
  ])
  return { alerts, ai }
}

export default function Layout({ session, paths, onLogout, children }:
  { session: Session; paths: string[]; onLogout: () => void; children: ReactNode }) {
  const { pathname } = useLocation()
  const { data } = usePolling(systemState, 5000, [])
  const items = NAV.filter((item) => paths.includes(item.path))
  const settings = inSettings(pathname)
  // chủ bãi tự đăng ký không vào được cho tới khi admin duyệt, nên phải báo cho admin
  const admin = session.role === 'ADMIN'
  const waiting = usePolling(() => (admin
    ? api<{ approved?: boolean }[]>('/api/users').then((list) => list.filter((u) => u.approved === false).length)
    : Promise.resolve(0)), 5000, [admin]).data ?? 0
  const shared = usePolling(() => (admin
    ? api<{ approved: boolean }[]>('/api/shared-lots').then((list) => list.filter((lot) => !lot.approved).length)
    : Promise.resolve(0)), 5000, [admin]).data ?? 0
  const title = settings ? 'Cài đặt' : items.find((i) => i.path === pathname)?.label

  return (
    <MotionConfig reducedMotion="user">
      <aside className="fixed inset-y-0 left-0 z-20 flex w-16 flex-col border-r border-line bg-panel lg:w-60">
        <div className="flex h-16 items-center gap-3 border-b border-line px-4">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-cyan to-blue text-bg">
            <ScanEye className="size-5" aria-hidden />
          </span>
          <strong className="hidden text-base lg:block">ParkVision <span className="text-cyan">AI</span></strong>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto p-2">
          {items.map(({ path, label, icon: Icon }) => (
            <NavLink key={path} to={path} end title={label}
              className={({ isActive }) => cn('flex items-center gap-3 rounded-lg px-3 py-2.5 text-muted no-underline hover:bg-panel2 hover:text-fg',
                (isActive || (path === '/manage' && settings)) && 'bg-cyan/10 text-cyan hover:text-cyan')}>
              <Icon className="size-5 shrink-0" aria-hidden />
              <span className="sr-only lg:not-sr-only">{label}</span>
              {[path === '/manage' && waiting, path === '/shared' && shared].map((count, i) => !!count && (
                <span key={i} aria-hidden className="ml-auto rounded-full bg-occupied px-1.5 text-[10px] font-bold text-white">{count}</span>
              ))}
            </NavLink>
          ))}
        </nav>
        <p className="hidden border-t border-line p-4 text-xs text-muted lg:block">Giám sát bãi đỗ xe bằng thị giác máy tính</p>
      </aside>

      <div className="min-h-screen pl-16 lg:pl-60">
        <header className="sticky top-0 z-10 flex h-16 items-center gap-3 border-b border-line bg-bg/85 px-4 backdrop-blur lg:px-6">
          <span className="truncate text-base font-semibold">{title}</span>
          <span className="flex-1" />
          {data && (
            <span className="hidden gap-2 sm:flex">
              <Badge tone={data.alerts === null ? 'red' : 'green'} dot>{data.alerts === null ? 'Máy chủ mất kết nối' : 'Máy chủ'}</Badge>
              <Badge tone={data.ai ? 'green' : 'slate'} dot>{data.ai ? 'AI đang chạy' : 'AI tắt'}</Badge>
            </span>
          )}
          <Link to="/alerts" aria-label={`Thông báo: ${data?.alerts ?? 0} cảnh báo đang mở`}
            className="relative grid size-9 place-items-center rounded-lg border border-line text-muted hover:text-cyan">
            <Bell className="size-4" aria-hidden />
            {!!data?.alerts && (
              <span className="absolute -right-1 -top-1 rounded-full bg-occupied px-1.5 text-[10px] font-bold text-white">{data.alerts}</span>
            )}
          </Link>
          <span className="flex items-center gap-2">
            <span className="grid size-9 place-items-center rounded-full bg-panel2 font-semibold uppercase text-cyan">{session.username[0]}</span>
            <span className="hidden leading-tight md:block">
              <span className="block font-medium">{session.username}</span>
              <span className="block text-xs text-muted">{session.role}</span>
            </span>
          </span>
          <button data-leave onClick={onLogout} aria-label="Đăng xuất" title="Đăng xuất" className="px-2.5">
            <LogOut className="size-4" aria-hidden />
          </button>
        </header>

        <main className="mx-auto max-w-[1440px] p-4 lg:p-6">
          {waiting > 0 && (
            <Link to="/users" className="mb-4 flex items-center gap-2 rounded-xl border border-cyan bg-cyan/10 px-4 py-3 font-semibold">
              <Bell className="size-4 shrink-0" aria-hidden />{waiting} tài khoản chủ bãi đang chờ duyệt. Bấm để xem.
            </Link>
          )}
          {shared > 0 && pathname !== '/shared' && (
            <Link to="/shared" className="mb-4 flex items-center gap-2 rounded-xl border border-cyan bg-cyan/10 px-4 py-3 font-semibold">
              <MapPinPlus className="size-4 shrink-0" aria-hidden />{shared} bãi được chia sẻ đang chờ duyệt. Bấm để xem.
            </Link>
          )}
          {settings && paths.includes('/users') && (
            <div className="mb-5 flex gap-1 border-b border-line">
              {[['/manage', 'Bãi & camera'], ['/users', 'Tài khoản & phân quyền']].map(([path, label]) => (
                <NavLink key={path} to={path}
                  className={({ isActive }) => cn('-mb-px border-b-2 border-transparent px-4 py-2 text-muted no-underline',
                    isActive && 'border-cyan text-cyan')}>{label}</NavLink>
              ))}
            </div>
          )}
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={pathname} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </MotionConfig>
  )
}
