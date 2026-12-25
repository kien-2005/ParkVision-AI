import { act, render, screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { mockFetch } from '../test/fetch'
import SlotMap from './SlotMap'

test('mất kết nối thì báo và tô xám mọi ô', async () => {
  vi.useFakeTimers()
  const routes: Record<string, [number, unknown?]> = {
    'GET /api/lots': [200, [{ id: 1, name: 'Penny' }]],
    'GET /api/cameras': [200, [{ id: 1, lotId: 1, name: 'Cam 1' }]],
    'GET /api/cameras/1/slots': [200, { areaId: 1, slots: [{ id: 'S01', polygon: [[0, 0], [9, 0], [9, 9]] }] }],
    'GET /api/status?lotId=1': [200, { slots: [{ code: 'S01', cameraId: 1, status: 'OCCUPIED' }] }],
  }
  mockFetch(routes)
  const { container } = render(<SlotMap />)
  await act(() => vi.advanceTimersByTimeAsync(100))
  expect(container.querySelector('polygon')?.getAttribute('class')).toBe('OCCUPIED')
  routes['GET /api/status?lotId=1'] = [500]
  await act(() => vi.advanceTimersByTimeAsync(3000))
  expect(screen.getByRole('alert').textContent).toContain('Mất kết nối')
  expect(container.querySelector('polygon')?.getAttribute('class')).toBe('UNKNOWN')
})
