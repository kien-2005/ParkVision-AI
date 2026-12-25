import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { expect, test, vi } from 'vitest'
import { mockFetch } from '../test/fetch'
import DrawSlots from './DrawSlots'

const polygon = [[0, 0], [9, 0], [9, 9]]

async function open(areaId: number | null) {
  const fetchMock = mockFetch({
    'GET /api/cameras': [200, [{ id: 1, lotId: 1, name: 'Cam 1' }]],
    'GET /api/lots/1/areas': [200, [{ id: 5, lotId: 1, name: 'Khu A' }]],
    'GET /api/cameras/1/slots': [200, { areaId, slots: [{ id: 'S01', polygon }, { id: 'S02', polygon }] }],
    'PUT /api/cameras/1/slots': [200, {}],
  })
  render(
    <MemoryRouter initialEntries={['/cameras/1/draw']}>
      <Routes><Route path="/cameras/:id/draw" element={<DrawSlots />} /></Routes>
    </MemoryRouter>)
  await screen.findByLabelText('Mã ô 1')
  return () => fetchMock.mock.calls.filter(([, init]) => init?.method === 'PUT')
}

const save = () => userEvent.click(screen.getByRole('button', { name: 'Lưu' }))

test('mã trùng thì báo lỗi, không lưu', async () => {
  const puts = await open(5)
  await userEvent.clear(screen.getByLabelText('Mã ô 2'))
  await userEvent.type(screen.getByLabelText('Mã ô 2'), 'S01')
  await save()
  expect(screen.getByRole('alert').textContent).toContain('trùng')
  expect(puts()).toHaveLength(0)
})

test('chưa chọn khu vực thì không lưu', async () => {
  const puts = await open(null)
  await save()
  expect(screen.getByRole('alert').textContent).toContain('khu vực')
  expect(puts()).toHaveLength(0)
})

test('bỏ ô thì hỏi xác nhận nêu mã; từ chối thì không lưu, đồng ý thì lưu', async () => {
  const confirm = vi.fn().mockReturnValueOnce(false).mockReturnValue(true)
  vi.stubGlobal('confirm', confirm)
  const puts = await open(5)
  await userEvent.click(screen.getByRole('button', { name: 'Xoá S02' }))
  await save()
  expect(confirm.mock.calls[0][0]).toContain('S02')
  expect(puts()).toHaveLength(0)
  await save()
  await vi.waitFor(() => expect(puts()).toHaveLength(1))
  expect(JSON.parse(String(puts()[0][1]?.body))).toEqual({ areaId: 5, slots: [{ id: 'S01', polygon }] })
})
