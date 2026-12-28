import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useEffect, useRef } from 'react'
import type { PublicLot } from '../lib/types'
import { known, position, type Position } from './lib'

type Props = { lots: PublicLot[]; me?: Position; onOpen: (id: number) => void }

export default function LotMap({ lots, me, onOpen }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map>(null)
  const layer = useRef<L.LayerGroup>(null)
  const fitted = useRef('')

  useEffect(() => {
    const created = L.map(box.current!).setView([46, 25], 6)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(created)
    map.current = created
    layer.current = L.layerGroup().addTo(created)
    return () => { created.remove(); map.current = null; fitted.current = '' }
  }, [])

  useEffect(() => {
    layer.current!.clearLayers()
    const points: Position[] = []
    for (const lot of lots) {
      const at = position(lot)
      if (!at) continue
      points.push(at)
      const full = known(lot) && lot.empty === 0
      const icon = L.divIcon({
        className: '', iconSize: [36, 36], iconAnchor: [18, 18],
        html: `<span class="pin ${!known(lot) ? 'UNKNOWN' : full ? 'OCCUPIED' : 'EMPTY'}">${known(lot) ? lot.empty : '?'}</span>`,
      })
      L.marker(at, { icon, title: lot.name }).on('click', () => onOpen(lot.id)).addTo(layer.current!)
    }
    if (me) {
      points.push(me)
      L.circleMarker(me, { radius: 8, color: '#fff', weight: 3, fillColor: '#2563eb', fillOpacity: 1 }).addTo(layer.current!)
    }
    // chỉ chỉnh khung khi danh sách điểm đổi, không giật lại mỗi lần cập nhật số
    const key = JSON.stringify(points)
    if (points.length && key !== fitted.current) {
      fitted.current = key
      map.current!.fitBounds(L.latLngBounds(points).pad(0.2), { maxZoom: 15 })
    }
  }, [lots, me, onOpen])

  return <div ref={box} className="h-72 w-full overflow-hidden rounded-2xl border border-line sm:h-96" aria-label="Bản đồ bãi xe" />
}
