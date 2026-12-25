import { act, renderHook } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { usePolling } from './usePolling'

const tick = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))

test('gọi lại sau mỗi khoảng, giữ lỗi, dừng khi rời trang', async () => {
  vi.useFakeTimers()
  const load = vi.fn().mockResolvedValueOnce(1).mockRejectedValueOnce(new Error('hỏng')).mockResolvedValue(2)
  const hook = renderHook(() => usePolling(load, 3000, []))
  await tick(0)
  expect(hook.result.current).toEqual({ data: 1, error: undefined })
  await tick(3000)
  expect(hook.result.current).toEqual({ data: 1, error: 'hỏng' })
  await tick(3000)
  expect(hook.result.current).toEqual({ data: 2, error: undefined })
  hook.unmount()
  await tick(9000)
  expect(load).toHaveBeenCalledTimes(3)
})

test('không gọi chồng khi yêu cầu trước chưa xong', async () => {
  vi.useFakeTimers()
  const load = vi.fn(() => new Promise<number>(() => {}))
  renderHook(() => usePolling(load, 3000, []))
  await tick(9000)
  expect(load).toHaveBeenCalledOnce()
})
