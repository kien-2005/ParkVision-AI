import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import History from './History'

const rows = Array.from({ length: 100 }, (_, i) => ({ slotId: 7, code: 'S01', status: 'EMPTY', at: new Date(i * 1000).toISOString() }))

test('gửi đúng bộ lọc và trang, đổi lọc thì về trang đầu', async () => {
  const urls: string[] = []
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    urls.push(url)
    const body = url.startsWith('/api/history') ? rows
      : url === '/api/cameras' ? [{ id: 1, name: 'Cam 1' }]
        : { slots: [{ id: 7, code: 'S01', cameraId: 1 }] }
    return new Response(JSON.stringify(body))
  }))
  render(<History />)
  await screen.findByRole('option', { name: 'Cam 1 · S01' })
  await userEvent.selectOptions(screen.getByLabelText('Ô'), '7')
  await userEvent.click(screen.getByRole('button', { name: 'Sau' }))
  await vi.waitFor(() => expect(urls).toContain('/api/history?page=1&slotId=7'))
  fireEvent.change(screen.getByLabelText('Từ'), { target: { value: '2026-12-25T09:30' } })
  const from = encodeURIComponent(new Date(2026, 11, 25, 9, 30).toISOString())
  await vi.waitFor(() => expect(urls).toContain(`/api/history?page=0&slotId=7&from=${from}`))
})
