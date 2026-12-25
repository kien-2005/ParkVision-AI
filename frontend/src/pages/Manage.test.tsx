import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { expect, test, vi } from 'vitest'
import { mockFetch } from '../test/fetch'
import Manage from './Manage'

const routes = (): Record<string, [number, unknown?]> => ({
  'GET /api/lots': [200, [{ id: 1, name: 'Penny', address: null }]],
  'GET /api/lots/1/areas': [200, []],
  'GET /api/cameras': [200, []],
  'DELETE /api/lots/1': [409, { message: 'Du lieu bi trung hoac dang duoc su dung' }],
  'POST /api/lots': [201, { id: 2 }],
})

test('xoá phải xác nhận, hiện lỗi của máy chủ, thêm xong tải lại', async () => {
  const fetchMock = mockFetch(routes())
  const calls = (method: string) => fetchMock.mock.calls.filter(([, init]) => (init?.method ?? 'GET') === method)
  const confirm = vi.fn().mockReturnValueOnce(false).mockReturnValue(true)
  vi.stubGlobal('confirm', confirm)
  render(<MemoryRouter><Manage /></MemoryRouter>)

  const remove = await screen.findByRole('button', { name: 'Xoá bãi Penny' })
  await userEvent.click(remove)
  expect(confirm.mock.calls[0][0]).toContain('Penny')
  expect(calls('DELETE')).toHaveLength(0)
  await userEvent.click(remove)
  expect((await screen.findByRole('alert')).textContent).toBe('Du lieu bi trung hoac dang duoc su dung')

  const before = calls('GET').length
  await userEvent.type(screen.getByLabelText('Tên bãi mới'), 'B')
  await userEvent.click(screen.getByRole('button', { name: 'Thêm bãi' }))
  await vi.waitFor(() => expect(calls('GET').length).toBeGreaterThan(before))
  expect(calls('POST')[0][1]?.body).toBe('{"name":"B","address":""}')
})
