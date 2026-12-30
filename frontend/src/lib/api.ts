import { clearSession, getSession } from './auth'

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

async function request(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers)
  const token = getSession()?.token
  if (token) headers.set('Authorization', `Bearer ${token}`)
  if (typeof init.body === 'string') headers.set('Content-Type', 'application/json')

  let response: Response
  try {
    // chỉ giới hạn yêu cầu đọc: để treo thì màn hình cứ giữ màu cũ
    const signal = init.method && init.method !== 'GET' ? undefined : AbortSignal.timeout(10000)
    response = await fetch(path, { ...init, headers, signal })
  } catch {
    throw new ApiError(0, 'Mất kết nối tới máy chủ')
  }
  if (response.ok) return response

  if (response.status === 401 && path !== '/api/auth/login') {
    clearSession()
    window.dispatchEvent(new Event('session-expired'))
  }
  const body = await response.json().catch(() => null)
  throw new ApiError(response.status, body?.message ?? `Lỗi ${response.status}`)
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await request(path, init)
  // 201/204 của một số API không có thân
  const text = await response.text()
  return (text ? JSON.parse(text) : undefined) as T
}

export async function apiBlob(path: string): Promise<Blob> {
  return (await request(path)).blob()
}

export const send = (method: string, body?: unknown): RequestInit => ({
  method,
  body: body === undefined ? undefined : JSON.stringify(body),
})
