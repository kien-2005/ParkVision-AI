import { selectCamera, type Camera } from '../lib/ai'

export default function CameraPicker({ cameras, current }: { cameras: Camera[]; current: string }) {
  return (
    <label className="flex items-center gap-2 text-muted">Camera{' '}
      {/* key: khi AI đã đổi camera thì ô chọn theo AI */}
      <select key={current} defaultValue={current} onChange={(e) => selectCamera(e.target.value)}>
        {cameras.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
    </label>
  )
}

export const AiOff = () => (
  <p role="alert" className="error">
    Không nhận được tín hiệu từ AI. Hãy chạy <code>./.venv/Scripts/python service.py</code> trong ai-service, trang sẽ tự hiện lại.
  </p>
)
