import { useState } from 'react'
import { loadAi, selectCamera, type VehicleRow, type VehicleState } from './ai'
import { api } from './api'
import { getSession } from './auth'
import { useLive, type Totals } from './live'
import type { Camera } from './types'
import { usePolling } from './usePolling'

const STORE = 'monitor-camera'

/**
 * Camera đang theo dõi. "s:3" là camera trên máy chủ (xem được từ mọi nơi);
 * giá trị khác là video chỉ có trên máy chạy AI.
 */
export function useMonitor() {
  const { data: ai, error: aiError } = usePolling(() => loadAi().catch(() => null), 2000, [])
  const servers = usePolling(() => api<Camera[]>('/api/cameras').catch(() => []), 30000, []).data
  const [picked, setPicked] = useState(() => sessionStorage.getItem(STORE) ?? '')

  // video chỉ có trên máy AI không thuộc bãi nào, nên chỉ Admin thấy
  const role = getSession()?.role
  const ownLotsOnly = role === 'MANAGER' || role === 'STAFF'
  const local = (ownLotsOnly ? [] : ai?.cameras ?? []).filter((c) => c.backend === undefined || !servers?.some((s) => s.id === c.backend))
  const options = [
    ...(servers ?? []).map((c) => ({ value: `s:${c.id}`, name: c.name })),
    ...local.map((c) => ({ value: c.id, name: `${c.name} (chỉ trên máy AI)` })),
  ]
  const current = ai?.cameras.find((c) => c.id === ai.camera)
  const following = current && (servers?.some((s) => s.id === current.backend) ? `s:${current.backend}` : current.id)
  // camera AI đang phân tích có thể thuộc bãi khác: chỉ theo nó khi người này được xem
  const has = (v: string | undefined) => options.some((o) => o.value === v)
  const value = has(picked) ? picked : has(following) ? following : options[0]?.value
  const serverId = value?.startsWith('s:') ? Number(value.slice(2)) : undefined
  const live = useLive(servers ? serverId : undefined)

  function choose(next: string) {
    sessionStorage.setItem(STORE, next)
    setPicked(next)
    const source = next.startsWith('s:') ? ai?.cameras.find((c) => c.backend === Number(next.slice(2)))?.id : next
    if (source) selectCamera(source)
  }

  // chưa có camera nào của mình thì không được mượn hình, số liệu của video đang chạy trên máy AI
  const noCamera = ownLotsOnly && serverId === undefined
  const status = !noCamera && serverId === undefined && ai?.ok ? ai.status : undefined
  const vehicles: VehicleRow[] | undefined = serverId === undefined ? status?.list : live.vehicles
  const totals: Totals | undefined = serverId === undefined ? status?.totals : live.totals
  const counts: Record<string, Partial<Record<VehicleState, number>>> = {}
  for (const v of vehicles ?? []) {
    counts[v.kind] = { ...counts[v.kind], [v.state]: (counts[v.kind]?.[v.state] ?? 0) + 1 }
  }
  return {
    ai, aiError, noCamera: noCamera && servers !== undefined, hidden: noCamera, options, value, choose, serverId, live, status, vehicles, totals, counts,
    name: options.find((o) => o.value === value)?.name,
    ready: servers !== undefined && ai !== undefined,
  }
}
