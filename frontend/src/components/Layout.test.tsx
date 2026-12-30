import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { expect, test } from 'vitest'
import type { Role } from '../lib/auth'
import { mockFetch } from '../test/fetch'
import Layout from './Layout'

const users = [{ id: 1, approved: true }, { id: 5, approved: false }]
const open = (role: Role) => {
  const fetchMock = mockFetch({ 'GET /api/alerts?open=true': [200, []], 'GET /ai/health': [200, { ok: true }], 'GET /api/users': [200, users] })
  render(
    <MemoryRouter>
      <Layout session={{ token: 't', role, username: 'u' }} paths={['/', '/manage', '/users']} onLogout={() => {}}>nội dung</Layout>
    </MemoryRouter>,
  )
  return fetchMock
}

test('admin được báo có tài khoản chờ duyệt', async () => {
  open('ADMIN')
  const link = await screen.findByRole('link', { name: /1 tài khoản chủ bãi đang chờ duyệt/ })
  expect(link.getAttribute('href')).toBe('/users')
})

test('vai trò khác không hỏi danh sách tài khoản', async () => {
  const fetchMock = open('STAFF')
  await screen.findByText('AI đang chạy')
  expect(screen.queryByText(/chờ duyệt/)).toBeNull()
  expect(fetchMock.mock.calls.some(([url]) => url === '/api/users')).toBe(false)
})
