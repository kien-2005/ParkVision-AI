import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, expect, test, vi } from 'vitest'
import { mockFetch } from '../test/fetch'
import { fakeSockets } from '../test/socket'
import Dashboard from './Dashboard'
import DrawSlots from './DrawSlots'
import History from './History'
import PublicLots from './PublicLots'

beforeEach(fakeSockets)

test('trang khách chỉ hiện số chỗ, không cần đăng nhập', async () => {
  mockFetch({ 'GET /api/public/lots': [200, [{ id: 1, name: 'Penny', address: 'Suceava', total: 18, empty: 3, occupied: 15, unknown: 0 }]] })
  render(<PublicLots />)
  expect(await screen.findByText('Penny')).toBeTruthy()
  expect(screen.getByText('3')).toBeTruthy()
  expect(screen.getByText(/chỗ trống trên 18/)).toBeTruthy()
})

test('dashboard dùng lưu lượng thật, không còn dữ liệu mẫu', async () => {
  const fetchMock = mockFetch({ 'GET /api/lots': [200, []], 'GET /api/cameras': [200, []], 'GET /api/alerts?open=true': [200, []],
    'GET /api/status': [200, { total: 0, empty: 0, occupied: 0, unknown: 0, occupancyRate: 0, slots: [] }] })
  render(<Dashboard />)
  expect((await screen.findAllByText(/Chưa có lượt qua vạch/)).length).toBeGreaterThan(0)
  expect(screen.queryByText('Dữ liệu mẫu')).toBeNull()
  expect(fetchMock.mock.calls.some(([url]) => url.startsWith('/api/traffic?from='))).toBe(true)
})

test('tra cứu xe và xem quỹ đạo', async () => {
  const row = { id: 5, cameraId: 1, runId: 'r', trackId: 42, kind: 'truck', state: 'parked',
    firstSeen: '2026-12-28T01:00:00Z', lastSeen: '2026-12-28T01:02:00Z', maxStillSeconds: 90 }
  mockFetch({
    'GET /api/cameras': [200, [{ id: 1, lotId: 1, name: 'Cam 1' }]],
    'GET /api/status': [200, { slots: [] }],
    'GET /api/vehicles?': [200, [row]],
    'GET /api/vehicles/5': [200, { ...row, trail: [[10, 10], [20, 30]] }],
  })
  const { container } = render(<History />)
  await userEvent.click(screen.getByRole('button', { name: 'Phương tiện' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Quỹ đạo xe #42' }))
  await vi.waitFor(() => expect(container.querySelector('polyline')?.getAttribute('points')).toBe('10,10 20,30'))
})

test('vẽ vạch đếm rồi lưu', async () => {
  const fetchMock = mockFetch({
    'GET /api/cameras': [200, [{ id: 1, lotId: 1, name: 'Cam 1' }]],
    'GET /api/lots/1/areas': [200, []],
    'GET /api/cameras/1/slots': [200, { areaId: null, slots: [] }],
    'GET /api/cameras/1/scene': [200, { lines: [], zones: [] }],
    'PUT /api/cameras/1/scene': [200, { lines: [], zones: [] }],
  })
  render(
    <MemoryRouter initialEntries={['/cameras/1/draw']}>
      <Routes><Route path="/cameras/:id/draw" element={<DrawSlots />} /></Routes>
    </MemoryRouter>)
  await userEvent.click(screen.getByRole('button', { name: 'Vạch đếm & vùng cấm đỗ' }))
  const canvas = await screen.findByTestId('canvas')
  canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 100, height: 100 }) as DOMRect
  await userEvent.pointer({ keys: '[MouseLeft]', target: canvas, coords: { clientX: 10, clientY: 50 } })
  await userEvent.pointer({ keys: '[MouseLeft]', target: canvas, coords: { clientX: 60, clientY: 50 } })
  await userEvent.click(screen.getByRole('button', { name: 'Lưu' }))
  const put = fetchMock.mock.calls.find(([, init]) => init?.method === 'PUT')!
  expect(JSON.parse(String(put[1]?.body))).toEqual({ lines: [{ id: 'L1', a: [10, 50], b: [60, 50] }], zones: [] })
  expect((await screen.findByRole('status')).textContent).toContain('Đã lưu')
})
