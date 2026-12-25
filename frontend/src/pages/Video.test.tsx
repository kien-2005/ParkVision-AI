import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { canSee } from '../lib/auth'
import { mockFetch } from '../test/fetch'
import Video from './Video'

beforeEach(() => { vi.useFakeTimers() })
afterEach(() => { vi.useRealTimers() })

const tick = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms) })
const cameras = { cameras: [{ id: 'suceava', name: 'Suceava' }, { id: 'deva', name: 'Deva' }], selected: 'suceava' }

test('shows the stream only while the AI is healthy and recovers by itself', async () => {
  const health = { ok: true, loading: false, camera: 'suceava' }
  mockFetch({ 'GET /ai/health': [200, health], 'GET /ai/cameras': [200, cameras] })
  render(<Video />)
  await tick(0)
  expect(screen.getByAltText('Video phân tích').getAttribute('src')).toBe('/ai/stream?camera=suceava')

  health.ok = false // AI đứng hình: thẻ img không tự báo lỗi
  await tick(2000)
  expect(screen.queryByAltText('Video phân tích')).toBeNull()
  expect(screen.getByRole('alert').textContent).toContain('service.py')

  health.ok = true
  await tick(2000)
  expect(screen.getByAltText('Video phân tích')).toBeTruthy()
})

test('switches to another camera', async () => {
  const health = { ok: true, loading: false, camera: 'suceava' }
  const fetchMock = mockFetch({
    'GET /ai/health': [200, health],
    'GET /ai/cameras': [200, cameras],
    'POST /ai/cameras/deva/select': [204],
  })
  render(<Video />)
  await tick(0)
  Object.assign(health, { ok: false, loading: true, camera: 'deva' })
  fireEvent.change(screen.getByLabelText('Camera'), { target: { value: 'deva' } })
  await tick(2000)
  expect(fetchMock.mock.calls.some(([url, init]) => url === '/ai/cameras/deva/select' && init?.method === 'POST')).toBe(true)
  expect(screen.getByText('Đang chuyển camera…')).toBeTruthy()
  expect(screen.queryByRole('alert')).toBeNull()

  Object.assign(health, { ok: true, loading: false })
  await tick(2000)
  expect(screen.getByAltText('Video phân tích').getAttribute('src')).toBe('/ai/stream?camera=deva')
})

test('explains when the AI is not running at all', async () => {
  mockFetch({ 'GET /ai/health': [502], 'GET /ai/cameras': [502] })
  render(<Video />)
  await tick(0)
  expect(screen.getByRole('alert')).toBeTruthy()
})

test('every role can watch', () => {
  expect(canSee('STAFF', '/video') && canSee('MANAGER', '/video')).toBe(true)
})
