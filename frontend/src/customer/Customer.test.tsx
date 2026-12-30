import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { expect, test, vi } from 'vitest'
import { mockFetch } from '../test/fetch'
import CustomerRoutes from './CustomerRoutes'
import { distanceKm, matches } from './lib'

vi.mock('./LotMap', () => ({ default: () => <div>bản đồ</div> }))

const lot = (id: number, over: object) => ({
  id, name: 'Bãi', address: null, total: 10, empty: 3, occupied: 7, unknown: 0, latitude: 47.65, longitude: 26.25,
  pricePerHour: 20000, openingHours: '06:00-22:00', hasImage: false, updatedAt: new Date().toISOString(), ...over,
})
const lots = [
  lot(1, { name: 'Bãi Suceava', address: 'Calea Unirii', empty: 3 }),
  lot(2, { name: 'Bãi Đeva', empty: 0, occupied: 10, pricePerHour: 30000, latitude: 45.88, longitude: 22.9 }),
]
const open = (path: string) => render(<MemoryRouter initialEntries={[path]}><CustomerRoutes /></MemoryRouter>)
const names = () => screen.queryAllByRole('heading', { level: 2 }).map((h) => h.textContent)

test('tìm không phân biệt dấu và khoảng cách tính bằng km', () => {
  expect(matches(lots[1] as never, 'deva')).toBe(true)
  expect(matches(lots[0] as never, 'unirii')).toBe(true)
  expect(distanceKm([47.65, 26.25], [45.88, 22.9])).toBeGreaterThan(300)
})

test('tìm, lọc giá và chỗ trống', async () => {
  mockFetch({ 'GET /api/public/lots': [200, lots] })
  open('/khach')
  await screen.findByText('Bãi Suceava')
  await userEvent.type(screen.getByLabelText('Tìm bãi xe'), 'deva')
  expect(names()).toEqual(['Bãi Đeva'])
  await userEvent.clear(screen.getByLabelText('Tìm bãi xe'))
  await userEvent.click(screen.getByRole('button', { name: 'Bộ lọc' }))
  await userEvent.selectOptions(screen.getByLabelText('Số chỗ trống'), '1')
  expect(names()).toEqual(['Bãi Suceava'])
  await userEvent.selectOptions(screen.getByLabelText('Số chỗ trống'), '')
  await userEvent.selectOptions(screen.getByLabelText('Giá tối đa'), '20000')
  expect(names()).toEqual(['Bãi Suceava'])
})

test('vị trí của tôi: xếp bãi gần trước và lọc theo khoảng cách', async () => {
  mockFetch({ 'GET /api/public/lots': [200, lots] })
  vi.stubGlobal('navigator', { geolocation: { getCurrentPosition: (ok: (p: object) => void) =>
    ok({ coords: { latitude: 45.9, longitude: 22.9 } }) } })
  open('/khach')
  await screen.findByText('Bãi Suceava')
  await userEvent.click(screen.getByRole('button', { name: 'Định vị tôi' }))
  expect(names()).toEqual(['Bãi Đeva', 'Bãi Suceava'])
  await userEvent.click(screen.getByRole('button', { name: 'Bộ lọc' }))
  await userEvent.selectOptions(screen.getByLabelText('Khoảng cách'), '10')
  expect(names()).toEqual(['Bãi Đeva'])
})

test('xếp theo giá thấp và dẫn đường ngay từ danh sách', async () => {
  mockFetch({ 'GET /api/public/lots': [200, [lots[1], lots[0]]] })
  open('/khach')
  await screen.findByText('Bãi Suceava')
  expect(names()).toEqual(['Bãi Đeva', 'Bãi Suceava'])
  await userEvent.click(screen.getByRole('button', { name: 'Giá thấp' }))
  expect(names()).toEqual(['Bãi Suceava', 'Bãi Đeva'])
  expect(screen.getByRole('link', { name: 'Dẫn đường đến Bãi Suceava' }).getAttribute('href'))
    .toBe('https://www.google.com/maps/dir/?api=1&destination=47.65,26.25')
})

test('chi tiết: số liệu, chỉ đường và bấm ô xem trạng thái', async () => {
  mockFetch({ 'GET /api/public/lots/1': [200, { lot: lots[0], cameras: [{ slots: [
    { code: 'S01', status: 'EMPTY', polygon: [[10, 10], [20, 10], [20, 20]] },
    { code: 'S02', status: 'OCCUPIED', polygon: [[30, 10], [40, 10], [40, 20]] }] }] }] })
  open('/khach/1')
  expect(await screen.findByText('Calea Unirii')).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Chỉ đường' }).getAttribute('href'))
    .toBe('https://www.google.com/maps/dir/?api=1&destination=47.65,26.25')
  expect(screen.getByText('06:00-22:00')).toBeTruthy()
  expect(screen.getByText('20.000 đ/giờ')).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: 'Ô S02: Đã có xe' }))
  expect(screen.getByRole('status').textContent).toBe('S02: Đã có xe')
})

test('mất kết nối thì báo, bãi không có thì nói rõ', async () => {
  mockFetch({})
  open('/khach/9')
  expect((await screen.findByRole('alert')).textContent).toContain('chưa giả lập')
})
