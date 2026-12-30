import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { setSession } from '../lib/auth'
import { mockFetch } from '../test/fetch'
import Users from './Users'

test('admin duyệt chủ bãi tự đăng ký', async () => {
  setSession({ token: 't', role: 'ADMIN', username: 'admin' })
  const fetchMock = mockFetch({
    'GET /api/users': [200, [{ id: 5, username: 'chu@example.com', role: 'MANAGER', lotIds: [], fullName: 'Trần B', approved: false,
      application: { name: 'Bãi của B', address: '2 Láng Hạ', carSlots: 10, motoSlots: 0, carOvernight: 90000, carMonthly: null } }]],
    'GET /api/lots': [200, []],
    'PUT /api/users/5': [200, {}],
  })
  render(<Users />)
  expect(await screen.findByText('Trần B')).toBeTruthy()
  expect(screen.getByText(/Bãi của B · 2 Láng Hạ/)).toBeTruthy()
  expect(screen.getByText(/10 ô tô .*90\.000 đ\/đêm/)).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: 'Duyệt chu@example.com' }))
  const put = fetchMock.mock.calls.find(([, init]) => init?.method === 'PUT')!
  expect(JSON.parse(String(put[1]!.body))).toEqual({ approved: true })
})
