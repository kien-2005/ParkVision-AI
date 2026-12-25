import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { mockFetch } from '../test/fetch'
import Login from './Login'

async function submit() {
  await userEvent.type(screen.getByLabelText('Tên đăng nhập'), 'admin')
  await userEvent.type(screen.getByLabelText('Mật khẩu'), 'password123')
  await userEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }))
}

test('đăng nhập sai hiện thông báo của máy chủ', async () => {
  mockFetch({ 'POST /api/auth/login': [401, { message: 'Sai ten dang nhap hoac mat khau' }] })
  render(<Login onLogin={vi.fn()} />)
  await submit()
  expect(await screen.findByRole('alert')).toHaveProperty('textContent', 'Sai ten dang nhap hoac mat khau')
})

test('đăng nhập đúng trả về phiên', async () => {
  mockFetch({ 'POST /api/auth/login': [200, { token: 't', role: 'STAFF' }] })
  const onLogin = vi.fn()
  render(<Login onLogin={onLogin} />)
  await submit()
  await vi.waitFor(() => expect(onLogin).toHaveBeenCalledWith({ token: 't', role: 'STAFF', username: 'admin' }))
})
