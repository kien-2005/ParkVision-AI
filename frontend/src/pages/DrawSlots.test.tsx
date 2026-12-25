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

const rename = async (row: number, code: string) => {
  await userEvent.clear(screen.getByLabelText(`Mã ô ${row}`))
  await userEvent.type(screen.getByLabelText(`Mã ô ${row}`), code)
}

test('đổi chéo mã hai ô thì không lưu (tránh lẫn lịch sử)', async () => {
  const puts = await open(5)
  await rename(1, 'S02')
  await rename(2, 'S01')
  await save()
  expect(screen.getByRole('alert').textContent).toContain('S02, S01')
  expect(puts()).toHaveLength(0)
})

test('xoá một ô rồi đánh lại mã ô sau thành mã đó thì không lưu', async () => {
  const puts = await open(5)
  await userEvent.click(screen.getByRole('button', { name: 'Xoá S01' }))
  await rename(1, 'S01')
  await save()
  expect(screen.getByRole('alert').textContent).toContain('S01')
  expect(puts()).toHaveLength(0)
})

test('còn hình đang vẽ dở thì không lưu', async () => {
  const puts = await open(5)
  await userEvent.click(screen.getByTestId('canvas'))
  await save()
  expect(screen.getByRole('alert').textContent).toContain('đang vẽ dở')
  expect(puts()).toHaveLength(0)
})

test('"Đã lưu" mất khi sửa tiếp, và rời trang lúc chưa lưu phải xác nhận', async () => {
  const confirm = vi.fn(() => false)
  vi.stubGlobal('confirm', confirm)
  await open(5)
  await save()
  expect((await screen.findByRole('status')).textContent).toContain('Khởi động lại AI')
  const back = screen.getByRole('link', { name: /Bãi & camera/ })
  await userEvent.click(back)
  expect(confirm).not.toHaveBeenCalled() // không có gì để mất
})

test('sửa xong chưa lưu mà bấm rời trang thì bị chặn', async () => {
  const confirm = vi.fn(() => false)
  vi.stubGlobal('confirm', confirm)
  await open(5)
  await save()
  await screen.findByRole('status')
  await rename(1, 'A1')
  expect(screen.queryByRole('status')).toBeNull()
  await userEvent.click(screen.getByRole('link', { name: /Bãi & camera/ }))
  expect(confirm).toHaveBeenCalledOnce()
  expect(screen.getByLabelText('Mã ô 1')).toBeTruthy()
  expect(window.dispatchEvent(new Event('beforeunload', { cancelable: true }))).toBe(false)
})

test('gõ mã trùng tạm thời không sinh ô ma trên ảnh', async () => {
  await open(5)
  await rename(1, 'S02')
  await userEvent.type(screen.getByLabelText('Mã ô 1'), '1')
  const labels = [...screen.getByTestId('canvas').querySelectorAll('.slot-label')].map((e) => e.textContent)
  expect(labels).toEqual(['S021', 'S02'])
})
