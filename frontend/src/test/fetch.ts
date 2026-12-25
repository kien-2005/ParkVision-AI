import { vi } from 'vitest'

/** Thay fetch bằng bảng "METHOD đường-dẫn" → [mã, thân]. */
export function mockFetch(routes: Record<string, [number, unknown?]>) {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const [status, body] = routes[`${init?.method ?? 'GET'} ${url}`] ?? [404, { message: `chưa giả lập ${url}` }]
    return new Response(status === 204 ? null : typeof body === 'string' ? body : JSON.stringify(body ?? {}), { status })
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}
