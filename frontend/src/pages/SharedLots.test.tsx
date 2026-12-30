import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { mockFetch } from '../test/fetch'
import SharedLots from './SharedLots'

const lot = { id: 7, name: 'Bãi phố Huế', address: '1 Phố Huế', latitude: 21.01, longitude: 105.85, kind: 'OUTDOOR', payment: 'FREE', price: null, rating: null, comment: null, approved: false, username: 'a@b.com' }

test('admin thấy người gửi và duyệt được', async () => {
  const fetchMock = mockFetch({ 'GET /api/shared-lots': [200, [lot]], 'POST /api/shared-lots/7/approve': [204] })
  render(<SharedLots />)
  expect(await screen.findByText(/a@b.com/)).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: 'Duyệt Bãi phố Huế' }))
  expect(fetchMock.mock.calls.some(([url]) => url === '/api/shared-lots/7/approve')).toBe(true)
})
