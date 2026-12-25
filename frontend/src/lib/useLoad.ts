import { useCallback, useEffect, useState } from 'react'

/** Tải một lần; reload() tải lại mà vẫn giữ dữ liệu đang hiện. */
export function useLoad<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T>()
  const [error, setError] = useState('')

  const reload = useCallback(async () => {
    try {
      setData(await load())
    } catch (e) {
      setError((e as Error).message)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { reload() }, [reload])

  /** Gọi API thay đổi dữ liệu rồi tải lại; trả về false nếu lỗi. */
  async function act(change: () => Promise<unknown>) {
    setError('')
    try {
      await change()
    } catch (e) {
      setError((e as Error).message)
      return false
    }
    await reload()
    return true
  }

  return { data, error, setError, act }
}
