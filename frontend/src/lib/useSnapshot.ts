import { useEffect, useState } from 'react'
import { apiBlob } from './api'

/** Ảnh nền của camera; null nếu chưa có. */
export function useSnapshot(cameraId: number | undefined): string | null {
  const [url, setUrl] = useState<string | null>(null)

  useEffect(() => {
    let stopped = false
    let created: string | null = null
    let retry: ReturnType<typeof setTimeout>
    setUrl(null)
    const load = () => apiBlob(`/api/cameras/${cameraId}/snapshot`).then((blob) => {
      if (stopped) return
      created = URL.createObjectURL(blob)
      setUrl(created)
    }, () => {
      // camera mới: chờ AI gửi khung đầu tiên
      if (!stopped) retry = setTimeout(load, 3000)
    })
    if (cameraId !== undefined) load()
    return () => {
      stopped = true
      clearTimeout(retry)
      if (created) URL.revokeObjectURL(created)
    }
  }, [cameraId])

  return url
}
