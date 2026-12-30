import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { expect, test, vi } from 'vitest'
import { getSession, setSession } from '../lib/auth'
import { mockFetch } from '../test/fetch'
import CustomerRoutes from './CustomerRoutes'

vi.mock('./LotMap', () => ({ default: () => <div>bản đồ</div> }))

const lot = (id: number, name: string) => ({
  id, name, address: null, total: 10, empty: 3, occupied: 7, unknown: 0, latitude: null, longitude: null,
  pricePerHour: 20000, openingHours: null, hasImage: false, updatedAt: new Date().toISOString(),
})
const lots = [lot(1, 'Bãi Một'), lot(2, 'Bãi Hai')]
const open = () => render(<MemoryRouter initialEntries={['/khach']}><CustomerRoutes /></MemoryRouter>)
const names = () => screen.queryAllByRole('heading', { level: 2 }).map((h) => h.textContent).filter((n) => n?.startsWith('Bãi '))

async function fill(password: string, again = password) {
  await userEvent.type(screen.getByLabelText('Họ và tên'), 'Nguyễn Văn A')
  await userEvent.type(screen.getByLabelText('Email'), 'a@example.com')
  await userEvent.type(screen.getByLabelText('Mật khẩu'), password)
  await userEvent.type(screen.getByLabelText('Xác nhận mật khẩu'), again)
  await userEvent.click(screen.getByRole('button', { name: 'Tạo tài khoản' }))
}

test('tài xế đăng ký xong được đăng nhập luôn', async () => {
  const fetchMock = mockFetch({
    'GET /api/public/lots': [200, lots],
    'POST /api/auth/register': [201, ''],
    'POST /api/auth/login': [200, { token: 't', role: 'DRIVER' }],
    'GET /api/favorites': [200, []],
  })
  open()
  await userEvent.click(screen.getByRole('button', { name: 'Đăng ký' }))
  await fill('matkhau123')
  expect(await screen.findByRole('button', { name: 'Đăng xuất' })).toBeTruthy()
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(getSession()).toEqual({ token: 't', role: 'DRIVER', username: 'a@example.com' })
  const body = fetchMock.mock.calls.find(([url]) => url === '/api/auth/register')![1]!.body
  expect(JSON.parse(String(body))).toEqual(
    { role: 'DRIVER', fullName: 'Nguyễn Văn A', email: 'a@example.com', password: 'matkhau123' })
})

test('chủ bãi đăng ký xong được báo chờ duyệt, không đăng nhập', async () => {
  const fetchMock = mockFetch({ 'GET /api/public/lots': [200, lots], 'POST /api/auth/register': [201, ''] })
  open()
  await userEvent.click(screen.getByRole('button', { name: 'Đăng ký' }))
  await userEvent.click(screen.getByRole('button', { name: 'Chủ bãi' }))
  const type = (label: string, text: string) => userEvent.type(screen.getByLabelText(label), text)
  await type('Tên bãi', 'Bãi của A')
  await type('Địa chỉ bãi', '1 Trần Duy Hưng')
  await type('Số chỗ ô tô', '20')
  await type('Giá qua đêm ô tô (đ)', '100000')
  await type('Số chỗ xe máy', '50')
  await type('Giá theo tháng xe máy (đ)', '120000')
  await fill('matkhau123')
  expect(await screen.findByText(/chờ admin duyệt/i)).toBeTruthy()
  expect(getSession()).toBeNull()
  expect(fetchMock.mock.calls.some(([url]) => url === '/api/auth/login')).toBe(false)
  const body = fetchMock.mock.calls.find(([url]) => url === '/api/auth/register')![1]!.body
  expect(JSON.parse(String(body)).lot).toEqual({
    name: 'Bãi của A', address: '1 Trần Duy Hưng', latitude: null, longitude: null,
    carSlots: 20, carOvernight: 100000, carMonthly: null, motoSlots: 50, motoOvernight: null, motoMonthly: 120000,
  })
})

test('thẻ bãi không có giá theo giờ thì hiện giá qua đêm và sức chứa', async () => {
  const owner = { ...lot(3, 'Bãi Ba'), pricePerHour: null, total: 0, empty: 0, occupied: 0, carSlots: 20, motoSlots: 50,
    carOvernight: 100000, carMonthly: null, motoOvernight: null, motoMonthly: 120000 }
  mockFetch({ 'GET /api/public/lots': [200, [owner]] })
  open()
  expect(await screen.findByText(/Ô tô 100\.000 đ\/đêm/)).toBeTruthy()
  expect(screen.getByText(/Sức chứa: 20 ô tô, 50 xe máy/)).toBeTruthy()
})

test('hai mật khẩu khác nhau thì không gửi đi', async () => {
  const fetchMock = mockFetch({ 'GET /api/public/lots': [200, lots] })
  open()
  await userEvent.click(screen.getByRole('button', { name: 'Đăng ký' }))
  await fill('matkhau123', 'matkhau124')
  expect(screen.getByRole('alert').textContent).toContain('không khớp')
  expect(fetchMock.mock.calls.some(([url]) => url === '/api/auth/register')).toBe(false)
})

test('tài xế lưu bãi và xem riêng bãi đã lưu', async () => {
  setSession({ token: 't', role: 'DRIVER', username: 'a@example.com' })
  const fetchMock = mockFetch({
    'GET /api/public/lots': [200, lots],
    'GET /api/favorites': [200, []],
    'PUT /api/favorites/2': [204],
  })
  open()
  await userEvent.click(await screen.findByRole('button', { name: 'Lưu Bãi Hai' }))
  expect(fetchMock.mock.calls.some(([url, init]) => url === '/api/favorites/2' && init?.method === 'PUT')).toBe(true)
  expect(await screen.findByRole('button', { name: 'Bỏ lưu Bãi Hai' })).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: 'Đã lưu' }))
  expect(names()).toEqual(['Bãi Hai'])
})

test('khách chưa đăng nhập không thấy nút lưu', async () => {
  mockFetch({ 'GET /api/public/lots': [200, lots] })
  open()
  await screen.findByText('Bãi Một')
  expect(screen.queryByRole('button', { name: /Lưu Bãi/ })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Đã lưu' })).toBeNull()
})
