import { isValidLocal } from './format'

export function rangeError(from: string, to: string): string | null {
  if (!from || !to) return 'Chọn đủ thời gian từ và đến'
  if (!isValidLocal(from) || !isValidLocal(to)) return 'Ngày không hợp lệ'
  const ms = new Date(to).getTime() - new Date(from).getTime()
  if (ms <= 0) return 'Thời gian "từ" phải trước "đến"'
  return ms > 31 * 24 * 3600 * 1000 ? 'Khoảng tối đa là 31 ngày' : null
}
