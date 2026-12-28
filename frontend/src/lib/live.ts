import { useEffect, useState } from 'react'
import type { VehicleRow, VehicleState } from './ai'
import { getSession } from './auth'

export type Totals = Record<string, { in: number; out: number }>
export type Live = { frame?: string; vehicles?: VehicleRow[]; totals?: Totals }

type Sent = { id: number; kind: string; state: VehicleState; stillS: number; seenS?: number }

const STALE_MS = 10000

/** Ảnh và số liệu trực tiếp của một camera qua máy chủ. Mất kết nối thì tự nối lại. */
export function useLive(cameraId: number | undefined): Live {
  const [live, setLive] = useState<Live>({})

  useEffect(() => {
    setLive({})
    if (cameraId === undefined) return
    let stopped = false
    let socket: WebSocket
    let retry: ReturnType<typeof setTimeout>
    let frame: string | undefined
    let last = Date.now()

    function connect() {
      const scheme = location.protocol === 'https:' ? 'wss' : 'ws'
      socket = new WebSocket(`${scheme}://${location.host}/api/ws`)
      // token nằm trong tin đầu tiên, không đặt trên đường dẫn
      socket.onopen = () => socket.send(JSON.stringify({ token: getSession()?.token, cameraId }))
      socket.onmessage = ({ data }) => {
        last = Date.now()
        if (data instanceof Blob) {
          const next = URL.createObjectURL(data)
          if (frame) URL.revokeObjectURL(frame)
          frame = next
          setLive((old) => ({ ...old, frame: next }))
          return
        }
        const message = JSON.parse(data)
        if (message.type !== 'tracking') return
        const vehicles = (message.vehicles as Sent[]).map((v) =>
          ({ id: v.id, kind: v.kind, state: v.state, still_s: v.stillS, seen_s: v.seenS ?? v.stillS }))
        setLive((old) => ({ ...old, vehicles, totals: message.totals }))
      }
      socket.onclose = () => { if (!stopped) retry = setTimeout(connect, 3000) }
    }
    connect()
    const stale = setInterval(() => { if (Date.now() - last > STALE_MS) setLive({}) }, 2000)
    return () => {
      stopped = true
      clearTimeout(retry)
      clearInterval(stale)
      socket.close()
      if (frame) URL.revokeObjectURL(frame)
    }
  }, [cameraId])

  return live
}
