import { vi } from 'vitest'

/** WebSocket giả: test tự đẩy tin nhắn bằng emit(). */
export class FakeSocket {
  static all: FakeSocket[] = []
  url: string
  sent: string[] = []
  closed = false
  onopen?: () => void
  onmessage?: (event: { data: unknown }) => void
  onclose?: () => void
  constructor(url: string) {
    this.url = url
    FakeSocket.all.push(this)
  }
  send(data: string) { this.sent.push(data) }
  close() { this.closed = true }
  emit(data: unknown) { this.onmessage?.({ data: data instanceof Blob ? data : JSON.stringify(data) }) }
}

export function fakeSockets() {
  FakeSocket.all = []
  sessionStorage.clear()
  vi.stubGlobal('WebSocket', FakeSocket)
  URL.createObjectURL = () => 'blob:frame'
  URL.revokeObjectURL = () => {}
}

export const tracking = (cameraId: number, vehicles: object[]) =>
  ({ type: 'tracking', cameraId, vehicles, events: [], totals: { L1: { in: 4, out: 2 } } })
