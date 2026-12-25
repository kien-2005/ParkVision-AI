import { useEffect, useState } from 'react'

/** Gọi load ngay rồi lặp lại; lần sau chỉ bắt đầu khi lần trước xong. */
export function usePolling<T>(load: () => Promise<T>, ms: number, deps: unknown[]) {
  const [state, setState] = useState<{ data?: T; error?: string }>({})

  useEffect(() => {
    let stopped = false
    let timer: ReturnType<typeof setTimeout>
    setState({}) // đổi bộ lọc thì không giữ số liệu cũ
    async function run() {
      try {
        const data = await load()
        if (!stopped) setState({ data, error: undefined })
      } catch (e) {
        if (!stopped) setState((old) => ({ data: old.data, error: (e as Error).message }))
      }
      if (!stopped) timer = setTimeout(run, ms)
    }
    run()
    return () => {
      stopped = true
      clearTimeout(timer)
    }
  }, deps) // eslint-disable-line react-hooks/exhaustive-deps

  return state
}
