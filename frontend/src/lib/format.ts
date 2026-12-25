const two = (n: number) => String(n).padStart(2, '0')

export function formatTime(iso: string): string {
  const d = new Date(iso)
  return `${two(d.getDate())}/${two(d.getMonth() + 1)}/${d.getFullYear()} `
    + `${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`
}

/** Giá trị cho ô datetime-local (giờ địa phương). */
export const toLocalInput = (d: Date) =>
  `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}T${two(d.getHours())}:${two(d.getMinutes())}`

export const toIso = (local: string) => new Date(local).toISOString()
