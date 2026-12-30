import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { LocateFixed } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

export type At = [number, number]

/** Bản đồ để ghim vị trí bãi: bấm vào đâu thì ghim ở đó. */
export default function LocationPicker({ at, onPick, hint = 'Bấm vào bản đồ đúng chỗ bãi xe, rồi bấm Lưu thông tin.' }:
  { at: At | null; onPick: (at: At) => void; hint?: string }) {
  const box = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map>(null)
  const pin = useRef<L.CircleMarker>(null)
  const pick = useRef(onPick)
  const [note, setNote] = useState('')
  pick.current = onPick

  useEffect(() => {
    const created = L.map(box.current!).setView(at ?? [21.03, 105.83], at ? 16 : 12) // Hà Nội
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(created)
    created.on('click', (e: L.LeafletMouseEvent) => pick.current([e.latlng.lat, e.latlng.lng]))
    map.current = created
    return () => { created.remove(); map.current = null; pin.current = null }
    // chỉ tạo một lần; vị trí đổi được xử lý ở effect dưới
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    pin.current?.remove()
    pin.current = null
    if (!at || Math.abs(at[0]) > 90 || Math.abs(at[1]) > 180) return
    pin.current = L.circleMarker(at, { radius: 11, color: '#fff', weight: 4, fillColor: '#e11d48', fillOpacity: 1 }).addTo(map.current!)
    if (!map.current!.getBounds().contains(at)) map.current!.setView(at, 16)
  }, [at?.[0], at?.[1]]) // eslint-disable-line react-hooks/exhaustive-deps

  function locate() {
    if (!navigator.geolocation) return setNote('Trình duyệt này không lấy được vị trí.')
    setNote('Đang lấy vị trí…')
    navigator.geolocation.getCurrentPosition(
      (p) => { setNote(''); pick.current([p.coords.latitude, p.coords.longitude]); map.current?.setView([p.coords.latitude, p.coords.longitude], 17) },
      () => setNote('Không lấy được vị trí. Hãy bấm trực tiếp lên bản đồ.'),
      { timeout: 10000 },
    )
  }

  return (
    <div className="grid w-full basis-full gap-2">
      <div className="flex flex-wrap items-center gap-3">
        <strong>Ghim vị trí bãi</strong>
        <span className="text-muted">{hint}</span>
        <button type="button" className="flex items-center gap-2" onClick={locate}>
          <LocateFixed className="size-4" aria-hidden />Vị trí của tôi
        </button>
        {note && <span role="alert" className="text-muted">{note}</span>}
      </div>
      <div ref={box} aria-label="Bản đồ ghim vị trí bãi" className="isolate h-80 w-full overflow-hidden rounded-xl border border-line" />
    </div>
  )
}
