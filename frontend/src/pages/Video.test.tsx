import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { canSee } from '../lib/auth'
import { mockFetch } from '../test/fetch'
import Video from './Video'

beforeEach(() => { vi.useFakeTimers() })
afterEach(() => { vi.useRealTimers() })

const tick = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms) })

test('shows the stream only while the AI is healthy and recovers by itself', async () => {
  const health = { ok: true }
  mockFetch({ 'GET /ai/health': [200, health] })
  render(<Video />)
  await tick(0)
  expect(screen.getByAltText('Video phân tích').getAttribute('src')).toBe('/ai/stream')

  health.ok = false // AI đứng hình: thẻ img không tự báo lỗi
  await tick(5000)
  expect(screen.queryByAltText('Video phân tích')).toBeNull()
  expect(screen.getByRole('alert').textContent).toContain('service.py')

  health.ok = true
  await tick(5000)
  expect(screen.getByAltText('Video phân tích')).toBeTruthy()
})

test('explains when the AI is not running at all', async () => {
  mockFetch({ 'GET /ai/health': [502] })
  render(<Video />)
  await tick(0)
  expect(screen.getByRole('alert')).toBeTruthy()
})

test('every role can watch', () => {
  expect(canSee('STAFF', '/video') && canSee('MANAGER', '/video')).toBe(true)
})
