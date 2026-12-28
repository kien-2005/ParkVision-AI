import { ScanEye } from 'lucide-react'
import { Link, Navigate, Route, Routes } from 'react-router-dom'
import './customer.css'
import Detail from './Detail'
import Home from './Home'

/** Website cho khách: giao diện sáng, không cần đăng nhập, không có video. */
export default function CustomerRoutes() {
  return (
    <div className="customer min-h-screen bg-bg text-fg">
      <nav className="border-b border-line bg-panel">
        <div className="mx-auto flex max-w-3xl items-center gap-4 px-4 py-3">
          <Link to="/khach" className="flex items-center gap-2 text-base font-bold text-fg">
            <span className="grid size-9 place-items-center rounded-lg bg-cyan text-white"><ScanEye className="size-5" aria-hidden /></span>
            ParkVision AI
          </Link>
          <Link to="/khach" className="ml-auto">Tìm bãi xe</Link>
          <a href="/" className="text-muted">Quản trị</a>
        </div>
      </nav>
      <main className="mx-auto max-w-3xl p-4">
        <Routes>
          <Route path="/khach" element={<Home />} />
          <Route path="/khach/:id" element={<Detail />} />
          <Route path="*" element={<Navigate to="/khach" replace />} />
        </Routes>
      </main>
    </div>
  )
}
