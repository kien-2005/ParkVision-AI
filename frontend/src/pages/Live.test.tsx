import { act, render, screen } from '@testing-library/react'
import { beforeEach, expect, test, vi } from 'vitest'
import { mockFetch } from '../test/fetch'
import { FakeSocket, fakeSockets, tracking } from '../test/socket'
import Vehicles from './Vehicles'
import Video from './Video'

beforeEach(fakeSockets)

const server = () => mockFetch({ 'GET /api/cameras': [200, [{ id: 1, lotId: 1, name: 'Cổng chính' }]] })

test('video và số liệu đi qua máy chủ', async () => {
  server()
  render(<Video />)
  await screen.findByRole('option', { name: 'Cổng chính' })
  await vi.waitFor(() => expect(FakeSocket.all.length).toBeGreaterThan(0))
  const socket = FakeSocket.all.at(-1)!
  act(() => socket.onopen?.())
  expect(JSON.parse(socket.sent[0]).cameraId).toBe(1)
  expect(socket.url).toContain('/api/ws')
  expect(socket.url).not.toContain('token')
  act(() => {
    socket.emit(new Blob(['x']))
    socket.emit(tracking(1, [{ id: 7, kind: 'bus', state: 'moving', stillS: 0, seenS: 12 }]))
  })
  expect(screen.getByAltText('Video phân tích').getAttribute('src')).toBe('blob:frame')
  expect(screen.getByText('Vào 4 · Ra 2')).toBeTruthy()
})

test('danh sách xe lấy từ máy chủ', async () => {
  server()
  render(<Vehicles />)
  await screen.findByRole('option', { name: 'Cổng chính' })
  await vi.waitFor(() => expect(FakeSocket.all.length).toBeGreaterThan(0))
  act(() => FakeSocket.all.at(-1)!.emit(tracking(1, [{ id: 9, kind: 'car', state: 'parked', stillS: 75, seenS: 130 }])))
  expect(screen.getByText('#9')).toBeTruthy()
  expect(screen.getByText('1 phút 15 giây')).toBeTruthy()
  expect(screen.getByText('2 phút 10 giây')).toBeTruthy()
})
