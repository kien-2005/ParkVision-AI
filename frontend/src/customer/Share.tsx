import { ArrowLeft, Search, Star } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import LocationPicker, { type At } from '../components/LocationPicker'
import { api, send } from '../lib/api'
import { KINDS, PAYMENTS } from './shared'

type Place = { display_name: string; lat: string; lon: string }

const EMPTY = { name: '', address: '', kind: 'OUTDOOR', payment: 'PER_VISIT', price: '', comment: '' }

export default function Share({ signedIn, onLogin }: { signedIn: boolean; onLogin: () => void }) {
  const [form, setForm] = useState(EMPTY)
  const [at, setAt] = useState<At | null>(null)
  const [rating, setRating] = useState(0)
  const [places, setPlaces] = useState<Place[]>([])
  const [searched, setSearched] = useState('')
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)
  const set = (key: keyof typeof EMPTY) => (e: { target: { value: string } }) => setForm((old) => ({ ...old, [key]: e.target.value }))

  // chỉ gọi khi bấm tìm (quy định của Nominatim); dùng fetch thường để token không đi ra ngoài
  async function search() {
    const q = form.address.trim()
    if (!q) return
    setSearched('Đang tìm…')
    setPlaces([])
    try {
      const response = await fetch(`https://nominatim.openstreetmap.org/search?${new URLSearchParams({ format: 'jsonv2', limit: '5', countrycodes: 'vn', q })}`)
      if (!response.ok) throw new Error()
      const found = (await response.json()) as Place[]
      setPlaces(found)
      setSearched(found.length ? '' : 'Không tìm thấy. Bạn hãy bấm thẳng lên bản đồ.')
    } catch {
      setSearched('Không tìm được địa chỉ lúc này. Bạn hãy bấm thẳng lên bản đồ.')
    }
  }

  function choose(place: Place) {
    setForm((old) => ({ ...old, address: place.display_name.slice(0, 200) }))
    setAt([Number(place.lat), Number(place.lon)])
    setPlaces([])
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!at) return setError('Hãy ghim vị trí bãi trên bản đồ.')
    setError('')
    setBusy(true)
    try {
      await api<unknown>('/api/shared-lots', send('POST', {
        ...form, latitude: at[0], longitude: at[1],
        price: form.payment === 'FREE' || form.price === '' ? null : Number(form.price), rating: rating || null,
      }))
      setDone(true)
      setForm(EMPTY)
      setAt(null)
      setRating(0)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="mx-auto max-w-6xl p-4">
      <Link to="/khach" className="inline-flex items-center gap-2 font-bold"><ArrowLeft className="size-4" aria-hidden />Quay lại</Link>
      <p className="mt-6 text-xs font-bold uppercase tracking-wide text-cyan">Đóng góp cộng đồng</p>
      <h1 className="my-1 text-3xl font-bold">Chia sẻ bãi đỗ</h1>
      <p className="text-muted">Giúp cộng đồng đỗ xe văn minh dễ tìm thấy những địa điểm hữu ích.</p>

      {!signedIn ? (
        <div className="mt-6 rounded-3xl border border-line bg-panel p-6">
          <p>Bạn cần đăng nhập để chia sẻ bãi đỗ. Bài gửi sẽ hiện sau khi admin duyệt.</p>
          <button className="primary mt-3" onClick={onLogin}>Đăng nhập để chia sẻ</button>
        </div>
      ) : (
        <form onSubmit={submit} className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
          <div className="grid gap-4 rounded-3xl border border-line bg-panel p-5">
            {done && <p role="status" className="rounded-xl bg-tint p-3 font-semibold text-cyan">Cảm ơn bạn! Bãi đỗ đang chờ admin duyệt.</p>}
            <label className="grid gap-1 font-semibold">Tên bãi đỗ
              <input required maxLength={100} placeholder="Ví dụ: Bãi đỗ xe phố Huế" value={form.name} onChange={set('name')} />
            </label>
            <div className="grid gap-1">
              <label htmlFor="share-address" className="font-semibold">Địa chỉ</label>
              <div className="flex gap-2">
                <input id="share-address" required maxLength={200} className="min-w-0 flex-1" placeholder="Nhập địa chỉ để tìm trên bản đồ"
                  value={form.address} onChange={set('address')}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void search() } }} />
                <button type="button" aria-label="Tìm địa chỉ trên bản đồ" onClick={search}><Search className="size-4" aria-hidden /></button>
              </div>
              <p className="text-xs text-muted">Bấm kính lúp thì địa chỉ được gửi tới OpenStreetMap để tìm.</p>
              {searched && <p role="status" className="text-muted">{searched}</p>}
              {places.length > 0 && (
                <ul className="grid gap-1">
                  {places.map((place) => (
                    <li key={`${place.lat},${place.lon}`}>
                      <button type="button" className="w-full text-left" onClick={() => choose(place)}>{place.display_name}</button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="grid gap-1 font-semibold">Loại hình
                <select value={form.kind} onChange={set('kind')}>
                  {Object.entries(KINDS).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
                </select>
              </label>
              <label className="grid gap-1 font-semibold">Thanh toán
                <select value={form.payment} onChange={set('payment')}>
                  {Object.entries(PAYMENTS).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
                </select>
              </label>
            </div>
            {form.payment !== 'FREE' && (
              <label className="grid gap-1 font-semibold">Giá tham khảo (VNĐ)
                <input type="number" min={0} max={100000000} placeholder="Ví dụ: 30000" value={form.price} onChange={set('price')} />
              </label>
            )}
            <fieldset className="grid gap-2 border-t border-line pt-4">
              <legend className="text-base font-bold">Đánh giá đầu tiên</legend>
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button key={n} type="button" aria-label={`${n} sao`} aria-pressed={rating === n} className="border-0! p-1!"
                    onClick={() => setRating(rating === n ? 0 : n)}>
                    <Star className={`size-7 ${n <= rating ? 'fill-current text-warn' : 'text-line'}`} aria-hidden />
                  </button>
                ))}
              </div>
              <textarea aria-label="Nhận xét" rows={4} maxLength={500} placeholder="Chia sẻ trải nghiệm của bạn về bãi đỗ…"
                value={form.comment} onChange={set('comment')} />
            </fieldset>
            {error && <p role="alert" className="error">{error}</p>}
            <button className="primary py-3 font-bold" disabled={busy}>Gửi bãi đỗ</button>
          </div>

          <div className="rounded-3xl border border-line bg-panel p-4">
            <p className="mb-2 font-bold">Xem trước vị trí</p>
            <LocationPicker at={at} onPick={(next) => { setAt(next); setError('') }} hint="Tìm địa chỉ hoặc bấm lên bản đồ đúng chỗ bãi xe." />
            <p className="mt-2 text-muted">{at ? `Toạ độ: ${at[0].toFixed(5)}, ${at[1].toFixed(5)}` : 'Chưa ghim vị trí.'}</p>
          </div>
        </form>
      )}
    </main>
  )
}
