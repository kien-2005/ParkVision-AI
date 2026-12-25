import { useEffect, useState } from 'react'
import { apiBlob } from './api'

/** Ảnh nền của camera; null nếu chưa có. */
export function useSnapshot(cameraId: number | undefined): string | null {
  const [url, setUrl] = useState<string | null>(null)

  useEffect(() => {
    let stopped = false
    let created: string | null = null
    setUrl(null)
    if (cameraId !== undefined) {
      apiBlob(`/api/cameras/${cameraId}/snapshot`).then((blob) => {
        if (stopped) return
        created = URL.createObjectURL(blob)
        setUrl(created)
      }, () => {})
    }
    return () => {
      stopped = true
      if (created) URL.revokeObjectURL(created)
    }
  }, [cameraId])

  return url
}
