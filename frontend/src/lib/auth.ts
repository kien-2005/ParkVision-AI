export type Role = 'ADMIN' | 'STAFF' | 'MANAGER'
export type Session = { token: string; role: Role; username: string }

const KEY = 'parkvision.session'

export function getSession(): Session | null {
  const saved = sessionStorage.getItem(KEY)
  return saved ? (JSON.parse(saved) as Session) : null
}

export const setSession = (session: Session) => sessionStorage.setItem(KEY, JSON.stringify(session))
export const clearSession = () => sessionStorage.removeItem(KEY)

/** Chỉ để ẩn menu; quyền thật do backend kiểm tra. */
export function canSee(role: Role, path: string): boolean {
  if (role === 'ADMIN') return true
  if (path === '/reports') return role === 'MANAGER'
  return ['/', '/video', '/vehicles', '/map', '/history', '/alerts'].includes(path)
}
