import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, test, vi } from 'vitest'
import { canSee } from '../lib/auth'
import { setSession } from '../lib/auth'
import { mockFetch } from '../test/fetch'
import Parking from './Parking'
import Users from './Users'

beforeEach(() => sessionStorage.clear())

const session = { id: 4, plate: 'SV12ABC', enteredAt: '2026-12-28T08:00:00Z', exitedAt: null, pricePerHour: 25000, fee: 50000, enteredBy: 'nv', exitedBy: null }

test('menu theo vai trò', () => {
  expect(['/parking', '/manage', '/users', '/reports'].map((p) => canSee('STAFF', p))).toEqual([true, false, false, false])
  expect(['/parking', '/manage', '/users', '/reports'].map((p) => canSee('MANAGER', p))).toEqual([true, true, true, true])
})

test('nhân viên cho xe vào rồi ra và thấy số tiền cần thu', async () => {
  setSession({ token: 't', role: 'STAFF', username: 'nv' })
  const fetchMock = mockFetch({
    'GET /api/lots': [200, [{ id: 2, name: 'Penny' }]],
    'GET /api/lots/2/parking': [200, [session]],
    'POST /api/lots/2/parking': [201, { ...session, id: 5, plate: 'B99XYZ' }],
    'POST /api/lots/2/parking/4/exit': [200, { ...session, exitedAt: '2026-12-28T09:30:00Z' }],
  })
  vi.stubGlobal('confirm', vi.fn(() => true))
  render(<Parking />)
  await userEvent.type(await screen.findByLabelText('Biển số'), 'b99 xyz')
  await userEvent.click(screen.getByRole('button', { name: 'Xe vào' }))
  expect((await screen.findByRole('status')).textContent).toContain('B99XYZ')
  expect(fetchMock.mock.calls.some(([, init]) => init?.body === '{"plate":"b99 xyz"}')).toBe(true)
  await userEvent.click(screen.getByRole('button', { name: 'Xe ra SV12ABC' }))
  await vi.waitFor(() => expect(screen.getByRole('status').textContent).toContain('thu 50.000 đ'))
  expect(screen.queryByRole('button', { name: 'Huỷ SV12ABC' })).toBeNull()
})

test('chủ bãi tạo nhân viên cho bãi của mình', async () => {
  setSession({ token: 't', role: 'MANAGER', username: 'chu' })
  const fetchMock = mockFetch({
    'GET /api/users': [200, []],
    'GET /api/lots': [200, [{ id: 2, name: 'Penny' }]],
    'POST /api/users': [201, {}],
  })
  render(<Users />)
  await userEvent.type(await screen.findByLabelText('Tên đăng nhập'), 'nv')
  await userEvent.type(screen.getByLabelText(/Mật khẩu \(/), 'matkhau123')
  expect(screen.queryByRole('option', { name: 'ADMIN' })).toBeNull()
  await userEvent.click(screen.getByRole('checkbox', { name: 'Penny' }))
  await userEvent.click(screen.getByRole('button', { name: 'Thêm' }))
  await vi.waitFor(() => expect(fetchMock.mock.calls.some(([, init]) =>
    init?.body === '{"username":"nv","password":"matkhau123","role":"STAFF","lotIds":[2]}')).toBe(true))
})
