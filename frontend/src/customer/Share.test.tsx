import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, expect, test, vi } from 'vitest'
import { setSession } from '../lib/auth'
import { mockFetch } from '../test/fetch'
import CustomerRoutes from './CustomerRoutes'
import { loadOtherLots, osmFacts } from './osm'

vi.mock('./LotMap', () => ({ default: () => <div>bản đồ</div> }))
vi.mock('../components/LocationPicker', () => ({
  default: ({ at, onPick }: { at: [number, number] | null; onPick: (p: [number, number]) => void }) =>
    <button type="button" onClick={() => onPick([21.01, 105.85])}>ghim {at?.join(',')}</button>,
}))

beforeEach(() => sessionStorage.clear())
const open = () => render(<MemoryRouter initialEntries={['/khach/chia-se']}><CustomerRoutes /></MemoryRouter>)

test('chưa đăng nhập thì mời đăng nhập, không có form', async () => {
  mockFetch({})
  open()
  expect(screen.getByRole('button', { name: 'Đăng nhập để chia sẻ' })).toBeTruthy()
  expect(screen.queryByLabelText('Tên bãi đỗ')).toBeNull()
})

test('tìm địa chỉ, ghim rồi gửi; thiếu ghim thì không gửi', async () => {
  setSession({ token: 't', role: 'DRIVER', username: 'a@b.com' })
  const sent: { url: string; init?: RequestInit }[] = []
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    sent.push({ url, init })
    if (url.startsWith('https://nominatim')) return new Response(JSON.stringify([{ display_name: '1 Phố Huế, Hà Nội', lat: '21.02', lon: '105.851' }]))
    if (url === '/api/shared-lots') return new Response(null, { status: 201 })
    return new Response('[]')
  }))
  // thân rỗng khi 201: api() không được đòi JSON
  open()
  await userEvent.type(screen.getByLabelText('Tên bãi đỗ'), 'Bãi phố Huế')
  await userEvent.type(screen.getByLabelText('Địa chỉ'), 'pho Hue')
  await userEvent.click(screen.getByRole('button', { name: 'Gửi bãi đỗ' }))
  expect(screen.getByRole('alert').textContent).toContain('Hãy ghim')

  await userEvent.click(screen.getByRole('button', { name: 'Tìm địa chỉ trên bản đồ' }))
  await userEvent.click(await screen.findByRole('button', { name: '1 Phố Huế, Hà Nội' }))
  expect(screen.getByRole('button', { name: 'ghim 21.02,105.851' })).toBeTruthy()
  const search = sent.find((s) => s.url.startsWith('https://nominatim'))!
  expect(search.url).toContain('q=pho+Hue')
  expect(search.init?.headers).toBeUndefined() // không gửi token ra ngoài

  await userEvent.type(screen.getByLabelText('Giá tham khảo (VNĐ)'), '30000')
  await userEvent.click(screen.getByRole('button', { name: '4 sao' }))
  await userEvent.click(screen.getByRole('button', { name: 'Gửi bãi đỗ' }))
  expect(await screen.findByText(/chờ admin duyệt/)).toBeTruthy()
  expect(JSON.parse(sent.find((s) => s.url === '/api/shared-lots')!.init!.body as string)).toEqual({
    name: 'Bãi phố Huế', address: '1 Phố Huế, Hà Nội', latitude: 21.02, longitude: 105.851,
    kind: 'OUTDOOR', payment: 'PER_VISIT', price: 30000, rating: 4, comment: '',
  })
})

test('bãi đã duyệt đi cùng lớp bãi OSM, ghi rõ do cộng đồng chia sẻ', async () => {
  mockFetch({
    'GET /osm-parking.json': [200, []],
    'GET /api/public/shared-lots': [200, [{ id: 3, name: 'Bãi phố Huế', address: '1 Phố Huế', latitude: 21.01, longitude: 105.85, kind: 'BASEMENT', payment: 'HOURLY', price: 15000, rating: 4, comment: 'Rộng' }]],
  })
  const [found] = await loadOtherLots()
  expect(found).toMatchObject({ id: 'share-3', lat: 21.01, lon: 105.85 })
  expect(osmFacts(found)).toBe('Cộng đồng chia sẻ · Hầm gửi xe · 15.000 đ/giờ · 4/5 sao · “Rộng”')
})
