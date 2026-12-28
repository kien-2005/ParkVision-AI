export default function CameraPicker({ options, value, onChange }:
  { options: { value: string; name: string }[]; value: string | undefined; onChange: (value: string) => void }) {
  return (
    <label className="flex items-center gap-2 text-muted">Camera{' '}
      <select value={value ?? ''} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.name}</option>)}
      </select>
    </label>
  )
}

export const AiOff = () => (
  <p role="alert" className="error">
    Không nhận được tín hiệu từ AI. Hãy chạy <code>./.venv/Scripts/python service.py</code> trong ai-service, trang sẽ tự hiện lại.
  </p>
)
