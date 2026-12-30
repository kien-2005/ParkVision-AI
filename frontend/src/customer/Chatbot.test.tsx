import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { expect, test, vi } from 'vitest'
import type { PublicLot } from '../lib/types'
import { mockFetch } from '../test/fetch'
import { reply } from './bot'
import Chatbot from './Chatbot'

const lot = (id: number, name: string, over: object = {}) => ({
  id, name, address: `Khu vực ${name.slice(4)}, Hà Nội`, total: 10, empty: 3, occupied: 7, unknown: 0,
  latitude: 21.03, longitude: 105.79, pricePerHour: 25000, openingHours: '06:00-22:00', hasImage: false,
  updatedAt: new Date().toISOString(), ...over,
}) as unknown as PublicLot

const lots = [
  lot(1, 'Bãi Cầu Giấy'),
  lot(2, 'Bãi Mỹ Đình', { latitude: 21.028, longitude: 105.774, pricePerHour: 20000 }),
  lot(3, 'Bãi Hoàn Kiếm', { longitude: 105.852, pricePerHour: 15000, empty: 0, occupied: 10 }),
  lot(4, 'Bãi Long Biên', { longitude: 105.888, pricePerHour: 20000 }),
]
const ids = (text: string, me?: [number, number]) => reply(text, lots, me).lots?.map((l) => l.id)

test('bãi gần tôi: chưa có vị trí thì xin, có rồi thì xếp gần trước và bỏ bãi hết chỗ', () => {
  expect(reply('bãi gần tôi', lots).needsLocation).toBe(true)
  expect(ids('Tìm bãi gần tôi', [21.03, 105.89])).toEqual([4, 1, 2])
})

test('bãi rẻ: chỉ lấy bãi còn chỗ, rẻ trước', () => {
  expect(ids('bãi nào rẻ nhất')).toEqual([2, 4, 1])
})

test('hỏi một bãi, gõ không dấu vẫn hiểu', () => {
  const answer = reply('my dinh con cho khong', lots)
  expect(answer.lots?.map((l) => l.id)).toEqual([2])
  expect(answer.text).toContain('còn 3/10 chỗ')
  expect(reply('gia Hoan Kiem', lots).text).toContain('hết chỗ')
})

test('gần điểm đến: bãi đó trước, rồi các bãi quanh còn chỗ', () => {
  expect(ids('gần Cầu Giấy')).toEqual([1, 2, 4])
  expect(ids('Mỹ Đình', undefined)).toEqual([2, 1, 4])
})

test('số liệu chưa có thì không bịa, câu lạ thì nói rõ làm được gì', () => {
  const blind = [lot(1, 'Bãi Cầu Giấy', { unknown: 10, empty: 0, occupied: 0 })]
  expect(reply('cau giay con cho khong', blind).text).toContain('chưa có số liệu')
  expect(reply('thời tiết hôm nay', lots).text).toContain('Mình chưa hiểu')
  expect(reply('bãi rẻ nhất', []).text).toContain('Chưa có bãi')
})

test('khung chat: mở, bấm gợi ý, xin vị trí rồi hiện bãi bấm được', async () => {
  mockFetch({ 'GET /api/public/lots': [200, lots] })
  vi.stubGlobal('navigator', { geolocation: { getCurrentPosition: (ok: (p: object) => void) =>
    ok({ coords: { latitude: 21.03, longitude: 105.79 } }) } })
  render(<MemoryRouter><Chatbot /></MemoryRouter>)
  await userEvent.click(screen.getByRole('button', { name: 'Mở trợ lý ParkVision AI' }))
  await userEvent.click(screen.getByRole('button', { name: 'Tìm bãi gần tôi' }))
  expect((await screen.findByRole('link', { name: 'Bãi Cầu Giấy' })).getAttribute('href')).toBe('/khach/1')
  await userEvent.type(screen.getByLabelText('Nhập câu hỏi của bạn'), 'long bien{Enter}')
  expect(await screen.findByText(/Bãi Long Biên còn 3\/10 chỗ/)).toBeTruthy()
})

test('trình duyệt trả Promise từ scrollIntoView thì khung chat không sập', async () => {
  mockFetch({ 'GET /api/public/lots': [200, lots] })
  const before = Element.prototype.scrollIntoView
  Element.prototype.scrollIntoView = (() => Promise.resolve()) as typeof before
  try {
    render(<MemoryRouter><Chatbot /></MemoryRouter>)
    await userEvent.click(screen.getByRole('button', { name: 'Mở trợ lý ParkVision AI' }))
    await userEvent.type(screen.getByLabelText('Nhập câu hỏi của bạn'), 'bai re nhat{Enter}')
    expect(await screen.findByText('Các bãi còn chỗ, giá thấp trước:')).toBeTruthy()
  } finally {
    Element.prototype.scrollIntoView = before
  }
})

const osm = (id: string, lon: number, over: object = {}) =>
  ({ id, name: `OSM ${id}`, address: null, lat: 21.03, lon, capacity: null, fee: null, hours: null, ...over })
const street = [osm('xa', 105.9), osm('gan', 105.791, { capacity: 40 }), osm('vua', 105.8), osm('kem', 105.775)]

test('bãi gần tôi gồm cả bãi OpenStreetMap, gần trước', () => {
  const answer = reply('bãi gần tôi', lots, [21.03, 105.79], street)
  expect(answer.lots?.map((l) => l.id)).toEqual([1, 2, 4])
  expect(answer.others?.map((l) => l.id)).toEqual(['gan', 'vua', 'kem'])
})

test('chưa có bãi nào của hệ thống thì vẫn tìm bãi OSM quanh mình', () => {
  expect(reply('bãi gần tôi', [], undefined, street).needsLocation).toBe(true)
  expect(reply('bãi gần tôi', [], [21.03, 105.9], street).others?.[0].id).toBe('xa')
})

test('gần điểm đến kèm bãi OSM quanh đó; chỉ hỏi số chỗ thì không kèm', () => {
  expect(reply('gần Mỹ Đình', lots, undefined, street).others?.[0].id).toBe('kem')
  expect(reply('my dinh con cho khong', lots, undefined, street).others).toBeUndefined()
})

test('khung chat hiện bãi OSM kèm đường chỉ đường và ghi rõ không có số chỗ', async () => {
  mockFetch({ 'GET /api/public/lots': [200, lots], 'GET /osm-parking.json': [200, street] })
  vi.stubGlobal('navigator', { geolocation: { getCurrentPosition: (ok: (p: object) => void) =>
    ok({ coords: { latitude: 21.03, longitude: 105.79 } }) } })
  render(<MemoryRouter><Chatbot /></MemoryRouter>)
  await userEvent.click(screen.getByRole('button', { name: 'Mở trợ lý ParkVision AI' }))
  await userEvent.click(screen.getByRole('button', { name: 'Tìm bãi gần tôi' }))
  expect((await screen.findByRole('link', { name: 'Chỉ đường đến OSM gan' })).getAttribute('href'))
    .toBe('https://www.google.com/maps/dir/?api=1&destination=21.03,105.791')
  expect(screen.getByText(/OpenStreetMap, không có số chỗ trống/)).toBeTruthy()
})
