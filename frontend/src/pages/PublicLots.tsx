import { ScanEye } from 'lucide-react'
import { Card } from '../components/ui'
import { api } from '../lib/api'
import type { PublicLot } from '../lib/types'
import { usePolling } from '../lib/usePolling'

/** Trang cho khách: không cần đăng nhập, chỉ có số chỗ, không có video. */
export default function PublicLots() {
  const { data, error } = usePolling(() => api<PublicLot[]>('/api/public/lots'), 5000, [])
  return (
    <main className="mx-auto max-w-4xl p-5">
      <header className="mb-6 flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-lg bg-gradient-to-br from-cyan to-blue text-bg">
          <ScanEye className="size-6" aria-hidden />
        </span>
        <div className="flex-1">
          <h1 className="mb-0">Chỗ đỗ còn trống</h1>
          <p className="text-muted">ParkVision AI, cập nhật mỗi 5 giây</p>
        </div>
        <a href="/">Đăng nhập</a>
      </header>
      {error && <p role="alert" className="error">Mất kết nối: {error}</p>}
      {data?.length === 0 && <p>Chưa có bãi nào được công khai.</p>}
      <div className={error ? 'stale grid gap-4 sm:grid-cols-2' : 'grid gap-4 sm:grid-cols-2'}>
        {data?.map((lot) => (
          <Card key={lot.id}>
            <h2 className="my-0">{lot.name}</h2>
            {lot.address && <p className="text-muted">{lot.address}</p>}
            {lot.total === 0 || lot.unknown === lot.total
              ? <p className="mt-3 text-muted">Chưa có số liệu.</p>
              : (
                <p className="mt-3 flex items-baseline gap-2">
                  <span className="text-5xl font-semibold tabular-nums text-empty">{lot.empty}</span>
                  <span className="text-muted">chỗ trống trên {lot.total}</span>
                </p>
              )}
            {lot.unknown > 0 && lot.unknown < lot.total && <p className="mt-1 text-xs text-muted">{lot.unknown} chỗ chưa rõ.</p>}
          </Card>
        ))}
      </div>
    </main>
  )
}
