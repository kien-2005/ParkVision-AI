// Gọi AI service trên cùng máy qua proxy /ai (chặng 2 sẽ chuyển qua backend).
export type Camera = { id: string; name: string }
export type Health = { ok: boolean; loading: boolean; camera: string }
export type VehicleState = 'moving' | 'stopped' | 'parked'
export type VehicleRow = { id: number; kind: string; state: VehicleState; still_s: number; seen_s: number }
export type AiStatus = {
  vehicles: Record<string, Partial<Record<VehicleState, number>>>
  list?: VehicleRow[]
  totals: Record<string, { in: number; out: number }>
  slots: Record<string, number>
}

export const STATE_LABEL: Record<VehicleState, string> = { moving: 'Đang chạy', stopped: 'Đang dừng', parked: 'Đang đỗ' }
export const KIND_LABEL: Record<string, string> = { car: 'Ô tô', motorcycle: 'Xe máy', bus: 'Xe buýt', truck: 'Xe tải' }

async function ask<T>(url: string): Promise<T> {
  const response = await fetch(url, { signal: AbortSignal.timeout(4000) })
  if (!response.ok) throw new Error(`${response.status}`)
  return response.json()
}

export async function loadAi() {
  const [health, list] = await Promise.all([
    ask<Health>('/ai/health'),
    ask<{ cameras: Camera[] }>('/ai/cameras'),
  ])
  // số liệu chỉ là phần thêm: hỏng thì vẫn xem được hình
  const status = await ask<AiStatus>('/ai/status').catch(() => null)
  return { ...health, cameras: list.cameras, status }
}

export const selectCamera = (id: string) => fetch(`/ai/cameras/${id}/select`, { method: 'POST' })

export function duration(seconds: number) {
  const s = Math.round(seconds)
  return s < 60 ? `${s} giây` : `${Math.floor(s / 60)} phút ${s % 60} giây`
}
