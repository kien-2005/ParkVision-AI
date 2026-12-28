import { useEffect } from 'react'

/** Chưa lưu mà đóng tab, bấm link, đổi mục hoặc đăng xuất thì hỏi lại. */
export function useLeaveGuard(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return
    const unload = (event: Event) => event.preventDefault()
    const click = (event: Event) => {
      if (!(event.target as Element).closest('a, [data-leave]')) return
      if (confirm('Các thay đổi chưa được lưu. Vẫn rời trang?')) return
      event.preventDefault()
      event.stopPropagation()
    }
    window.addEventListener('beforeunload', unload)
    document.addEventListener('click', click, true)
    return () => {
      window.removeEventListener('beforeunload', unload)
      document.removeEventListener('click', click, true)
    }
  }, [dirty])
}
