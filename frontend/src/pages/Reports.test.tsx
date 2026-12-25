import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { mockFetch } from '../test/fetch'
import Reports from './Reports'

test('khoảng sai thì không gọi API báo cáo; không có dữ liệu thì nói rõ', async () => {
  const fetchMock = mockFetch({ 'GET /api/lots': [200, [{ id: 1, name: 'Penny' }]] })
  const reportCalls = () => fetchMock.mock.calls.filter(([url]) => url.startsWith('/api/reports'))
  render(<Reports />)
  await screen.findByRole('option', { name: 'Penny' })
  fireEvent.change(screen.getByLabelText('Từ'), { target: { value: '2027-01-01T00:00' } })
  await userEvent.click(screen.getByRole('button', { name: 'Xem báo cáo' }))
  expect(screen.getByRole('alert').textContent).toBe('Thời gian "từ" phải trước "đến"')
  expect(reportCalls()).toHaveLength(0)

  fetchMock.mockImplementation(async () => new Response('[]'))
  fireEvent.change(screen.getByLabelText('Từ'), { target: { value: '2026-01-01T00:00' } })
  fireEvent.change(screen.getByLabelText('Đến'), { target: { value: '2026-01-02T00:00' } })
  await userEvent.click(screen.getByRole('button', { name: 'Xem báo cáo' }))
  expect(await screen.findByText('Chưa có dữ liệu')).toBeTruthy()
  expect(reportCalls()[0][0]).toContain('lotId=1&from=')
})
