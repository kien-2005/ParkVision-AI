import { expect, test, vi } from 'vitest'
import { mockFetch } from '../test/fetch'
import { api } from './api'
import { getSession, setSession } from './auth'

const session = { token: 'abc', role: 'ADMIN' as const, username: 'a' }

test('gắn token vào yêu cầu', async () => {
  setSession(session)
  const fetchMock = mockFetch({ 'GET /api/lots': [200, []] })
  await expect(api('/api/lots')).resolves.toEqual([])
  expect(new Headers(fetchMock.mock.calls[0][1]?.headers).get('Authorization')).toBe('Bearer abc')
})

test('204 trả về undefined', async () => {
  mockFetch({ 'DELETE /api/lots/1': [204] })
  await expect(api('/api/lots/1', { method: 'DELETE' })).resolves.toBeUndefined()
})

test('401 xoá phiên và báo hết hạn', async () => {
  setSession(session)
  const expired = vi.fn()
  window.addEventListener('session-expired', expired)
  mockFetch({ 'GET /api/status': [401] })
  await expect(api('/api/status')).rejects.toMatchObject({ status: 401 })
  expect(getSession()).toBeNull()
  expect(expired).toHaveBeenCalledOnce()
  window.removeEventListener('session-expired', expired)
})

test('401 khi đăng nhập không tính là hết hạn', async () => {
  const expired = vi.fn()
  window.addEventListener('session-expired', expired)
  mockFetch({ 'POST /api/auth/login': [401, { message: 'Sai' }] })
  await expect(api('/api/auth/login', { method: 'POST' })).rejects.toMatchObject({ message: 'Sai' })
  expect(expired).not.toHaveBeenCalled()
  window.removeEventListener('session-expired', expired)
})

test('lỗi không có message thì hiện mã', async () => {
  mockFetch({ 'GET /api/lots': [500, 'boom'] })
  await expect(api('/api/lots')).rejects.toMatchObject({ message: 'Lỗi 500' })
})

test('máy chủ treo không trả lời thì sau 10 giây báo mất kết nối', async () => {
  const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(AbortSignal.abort())
  vi.stubGlobal('fetch', vi.fn((_url: string, init?: RequestInit) =>
    init?.signal?.aborted ? Promise.reject(new DOMException('quá giờ', 'TimeoutError')) : new Promise(() => {})))
  await expect(Promise.race([
    api('/api/status'),
    new Promise((resolve) => setTimeout(() => resolve('vẫn treo'), 200)),
  ])).rejects.toMatchObject({ message: 'Mất kết nối tới máy chủ' })
  expect(timeout).toHaveBeenCalledWith(10000)
  timeout.mockRestore()
})
