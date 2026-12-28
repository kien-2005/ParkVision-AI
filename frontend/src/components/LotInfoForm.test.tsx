import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { mockFetch } from '../test/fetch'
import LotInfoForm from './LotInfoForm'

test('điền sẵn thông tin cũ và lưu lại cho khách', async () => {
  const fetchMock = mockFetch({
    'GET /api/lots/1/info': [200, { latitude: 47.65, longitude: 26.25, pricePerHour: null, openingHours: null }],
    'PUT /api/lots/1/info': [204],
  })
  render(<LotInfoForm lotId={1} />)
  await userEvent.type(await screen.findByLabelText('Giá (VND/giờ)'), '25000')
  await userEvent.type(screen.getByLabelText('Giờ hoạt động'), '24/7')
  await userEvent.click(screen.getByRole('button', { name: 'Lưu thông tin' }))
  expect((await screen.findByRole('status')).textContent).toContain('Đã lưu')
  const put = fetchMock.mock.calls.find(([, init]) => init?.method === 'PUT')!
  expect(JSON.parse(put[1]!.body as string)).toEqual({ latitude: 47.65, longitude: 26.25, pricePerHour: 25000, openingHours: '24/7' })
})
