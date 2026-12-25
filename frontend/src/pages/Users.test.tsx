import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { mockFetch } from '../test/fetch'
import Users from './Users'

test('xoá tài khoản phải xác nhận; đổi vai trò gọi PUT', async () => {
  const fetchMock = mockFetch({
    'GET /api/users': [200, [{ id: 3, username: 'bao', role: 'STAFF' }]],
    'PUT /api/users/3': [200, {}],
  })
  vi.stubGlobal('confirm', vi.fn(() => false))
  render(<Users />)
  await userEvent.click(await screen.findByRole('button', { name: 'Xoá bao' }))
  expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'DELETE')).toBe(false)
  await userEvent.selectOptions(screen.getByLabelText('Vai trò của bao'), 'MANAGER')
  await vi.waitFor(() => expect(fetchMock.mock.calls.some(([, init]) => init?.body === '{"role":"MANAGER"}')).toBe(true))
})
