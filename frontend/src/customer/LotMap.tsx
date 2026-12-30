import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useEffect, useRef } from 'react'
import type { PublicLot } from '../lib/types'
import { directions, known, position, type Position } from './lib'
import { osmFacts, type OsmLot } from './osm'

type Props = { lots: PublicLot[]; me?: Position; onOpen: (id: number) => void; panel?: boolean; extra?: OsmLot[] }

export default function LotMap({ lots, me, onOpen, panel, extra }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map>(null)
  const layer = useRef<L.LayerGroup>(null)
  const fitted = useRef('')
  const others = useRef<L.LayerGroup>(null)

  useEffect(() => {
    const created = L.map(box.current!, { zoomControl: false }).setView([21.03, 105.83], 12) // Hà Nội
    L.control.zoom({ position: 'bottomright' }).addTo(created)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(created)
    map.current = created
    others.current = L.layerGroup().addTo(created)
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
        className: '', iconSize: [40, 40], iconAnchor: [20, 48],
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
      // chừa chỗ cho bảng bên trái trên màn rộng
      const left = panel && window.innerWidth >= 768 ? 430 : 30
      map.current!.fitBounds(L.latLngBounds(points), { maxZoom: 15, paddingTopLeft: [left, 80], paddingBottomRight: [60, 40] })
    }
  }, [lots, me, onOpen, panel])

  // hàng trăm chấm: vẽ bằng canvas cho nhẹ, và không kéo khung bản đồ theo chúng
  useEffect(() => {
    others.current!.clearLayers()
    if (!extra?.length) return
    const renderer = L.canvas({ padding: 0.5 })
    for (const lot of extra) {
      const popup = () => {
        // dữ liệu do người ngoài nhập: chỉ gán bằng textContent
        const box = document.createElement('div')
        for (const text of [lot.name, lot.address, osmFacts(lot), 'Không có số chỗ trống']) {
          if (text) box.appendChild(document.createElement('div')).textContent = text
        }
        const link = box.appendChild(document.createElement('a'))
        Object.assign(link, { href: directions([lot.lat, lot.lon]), target: '_blank', rel: 'noreferrer', textContent: 'Dẫn đường' })
        return box
      }
      L.circleMarker([lot.lat, lot.lon], { renderer, radius: 6, color: '#fff', weight: 2, fillColor: '#475569', fillOpacity: 0.9 })
        .bindPopup(popup).addTo(others.current!)
    }
    return () => { renderer.remove() }
  }, [extra])

  return <div ref={box} className="h-full w-full" aria-label="Bản đồ bãi xe" />
}
