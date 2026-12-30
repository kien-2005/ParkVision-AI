import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { expect, test, vi } from 'vitest'
import { mockFetch } from '../test/fetch'
import CustomerRoutes from './CustomerRoutes'

const shown = vi.fn()
vi.mock('./LotMap', () => ({ default: (props: { extra?: unknown[] }) => { shown(props.extra?.length ?? 0); return <div>bản đồ</div> } }))

const osm = (n: number, over: object = {}) =>
  ({ id: `node/${n}`, name: 'Bãi đỗ xe', address: null, lat: 21 + n / 1000, lon: 105.8, capacity: null, fee: null, hours: null, ...over })
const many = [...Array.from({ length: 40 }, (_, i) => osm(i)), osm(99, { name: 'Hầm Tràng Tiền', capacity: 120, fee: true })]
const open = () => render(<MemoryRouter initialEntries={['/khach']}><CustomerRoutes /></MemoryRouter>)
const cards = () => screen.queryAllByRole('link', { name: /^Dẫn đường đến / })

test('hiện bãi từ OpenStreetMap: tất cả trên bản đồ, 30 trong danh sách, bãi có tên đứng trước', async () => {
  mockFetch({ 'GET /api/public/lots': [200, []], 'GET /osm-parking.json': [200, many] })
  open()
  expect(await screen.findByText('Hầm Tràng Tiền')).toBeTruthy()
  expect(cards()).toHaveLength(30)
  expect(cards()[0].getAttribute('href')).toBe('https://www.google.com/maps/dir/?api=1&destination=21.099,105.8')
  expect(screen.getByText(/Sức chứa: 120/)).toBeTruthy()
  expect(screen.getByText(/OpenStreetMap, không có số chỗ trống/)).toBeTruthy()
  expect(shown).toHaveBeenLastCalledWith(41)

  await userEvent.type(screen.getByLabelText('Tìm bãi xe'), 'trang tien')
  expect(cards()).toHaveLength(1)
  await userEvent.click(screen.getByRole('button', { name: 'Bãi khác' }))
  expect(cards()).toHaveLength(0)
  expect(shown).toHaveBeenLastCalledWith(0)
})
