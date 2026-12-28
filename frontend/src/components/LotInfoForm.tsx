import { useEffect, useState, type FormEvent } from 'react'
import { api, send } from '../lib/api'

type Info = { latitude: number | null; longitude: number | null; pricePerHour: number | null; openingHours: string | null }

/** Thu ảnh về tối đa 1600px và đổi sang JPEG: ảnh điện thoại thường quá 2 MB. */
async function toJpeg(file: File): Promise<Blob> {
  const image = await createImageBitmap(file)
  const scale = Math.min(1, 1600 / Math.max(image.width, image.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(image.width * scale)
  canvas.height = Math.round(image.height * scale)
  canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height)
  return new Promise((done, fail) =>
    canvas.toBlob((blob) => (blob ? done(blob) : fail(new Error('Không đọc được ảnh'))), 'image/jpeg', 0.85))
}

export default function LotInfoForm({ lotId }: { lotId: number }) {
  const [info, setInfo] = useState<Info>()
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    api<Info>(`/api/lots/${lotId}/info`).then(setInfo, (e: Error) => setError(e.message))
  }, [lotId])

  if (!info) return error ? <p role="alert" className="error">{error}</p> : <p className="text-muted">Đang tải…</p>

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setMessage('')
    const data = new FormData(event.currentTarget)
    const number = (name: string) => (data.get(name) === '' ? null : Number(data.get(name)))
    const file = data.get('image') as File | null
    try {
      await api(`/api/lots/${lotId}/info`, send('PUT', {
        latitude: number('latitude'), longitude: number('longitude'), pricePerHour: number('pricePerHour'),
        openingHours: String(data.get('openingHours')).trim() || null,
      }))
      if (file?.size) await api(`/api/lots/${lotId}/image`, { method: 'PUT', body: await toJpeg(file) })
      setMessage('Đã lưu. Khách thấy khi bãi được đánh dấu "Công khai cho khách".')
    } catch (e) {
      setError((e as Error).message)
    }
  }

  const input = (name: keyof Info, label: string, props: object) => (
    <label>{label}<input name={name} defaultValue={info[name] ?? ''} {...props} /></label>
  )

  return (
    <form className="row" onSubmit={save}>
      {input('latitude', 'Vĩ độ', { type: 'number', step: 'any', min: -90, max: 90 })}
      {input('longitude', 'Kinh độ', { type: 'number', step: 'any', min: -180, max: 180 })}
      {input('pricePerHour', 'Giá (VND/giờ)', { type: 'number', step: 'any', min: 0, max: 1000000, placeholder: '20000' })}
      {input('openingHours', 'Giờ hoạt động', { maxLength: 100, placeholder: '06:00-22:00' })}
      <label>Ảnh bãi xe<input type="file" name="image" accept="image/*" /></label>
      <button>Lưu thông tin</button>
      {error && <p role="alert" className="error">{error}</p>}
      {message && <p role="status">{message}</p>}
    </form>
  )
}
