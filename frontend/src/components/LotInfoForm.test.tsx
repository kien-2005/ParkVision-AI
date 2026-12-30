import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { mockFetch } from '../test/fetch'
import LotInfoForm from './LotInfoForm'

vi.mock('./LocationPicker', () => ({
  default: ({ onPick }: { onPick: (at: [number, number]) => void }) =>
    <button type="button" onClick={() => onPick([20.980123456, 105.774])}>bấm lên bản đồ</button>,
}))

test('ghim trên bản đồ thì toạ độ được lưu', async () => {
  const fetchMock = mockFetch({ 'GET /api/lots/5/info': [200, { latitude: null, longitude: null }], 'PUT /api/lots/5/info': [204] })
  render(<LotInfoForm lotId={5} />)
  await userEvent.click(await screen.findByRole('button', { name: 'bấm lên bản đồ' }))
  expect((screen.getByLabelText('Vĩ độ') as HTMLInputElement).value).toBe('20.980123')
  await userEvent.click(screen.getByRole('button', { name: 'Lưu thông tin' }))
  await screen.findByRole('status')
  const body = JSON.parse(fetchMock.mock.calls.find(([, init]) => init?.method === 'PUT')![1]!.body as string)
  expect([body.latitude, body.longitude]).toEqual([20.980123, 105.774])
})

test('điền sẵn thông tin cũ và lưu lại cho khách', async () => {
  const fetchMock = mockFetch({
    'GET /api/lots/1/info': [200, { latitude: 47.65, longitude: 26.25, pricePerHour: null, openingHours: null }],
    'PUT /api/lots/1/info': [204],
  })
  render(<LotInfoForm lotId={1} />)
  await userEvent.type(await screen.findByLabelText('Giá (VND/giờ)'), '25000')
  await userEvent.type(screen.getByLabelText('Giờ hoạt động'), '24/7')
  await userEvent.type(screen.getByLabelText('Số chỗ ô tô'), '20')
  await userEvent.type(screen.getByLabelText('Giá theo tháng ô tô (đ)'), '1500000')
  await userEvent.click(screen.getByRole('button', { name: 'Lưu thông tin' }))
  expect((await screen.findByRole('status')).textContent).toContain('Đã lưu')
  const put = fetchMock.mock.calls.find(([, init]) => init?.method === 'PUT')!
  expect(JSON.parse(put[1]!.body as string)).toEqual({ latitude: 47.65, longitude: 26.25, pricePerHour: 25000, openingHours: '24/7',
    carSlots: 20, carOvernight: null, carMonthly: 1500000, motoSlots: null, motoOvernight: null, motoMonthly: null,
  })
})
