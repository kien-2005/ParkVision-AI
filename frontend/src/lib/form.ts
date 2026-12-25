import type { FormEvent } from 'react'

/** Chặn tải lại trang và trả về giá trị các ô trong form. */
export function values(event: FormEvent<HTMLFormElement>): Record<string, string> {
  event.preventDefault()
  return Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>
}
