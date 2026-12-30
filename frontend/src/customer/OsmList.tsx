import { Navigation } from 'lucide-react'
import { directions } from './lib'
import { osmFacts, type OsmLot } from './osm'

const LIMIT = 30

export default function OsmList({ lots }: { lots: (OsmLot & { km: number })[] }) {
  if (!lots.length) return null
  return (
    <div className="mt-5">
      <p className="text-base font-bold uppercase">Bãi khác trong khu vực</p>
      <p className="text-xs text-muted">
        Từ cộng đồng chia sẻ và OpenStreetMap, không có số chỗ trống. Hiện {Math.min(LIMIT, lots.length)}/{lots.length}, xem đủ trên bản đồ.
      </p>
      <ul className="mt-3 grid gap-2">
        {lots.slice(0, LIMIT).map((lot) => (
          <li key={lot.id} className="flex items-center justify-between gap-3 rounded-2xl border border-line p-3">
            <div className="min-w-0">
              <h3 className="my-0 text-sm font-semibold">{lot.name}</h3>
              {lot.address && <p className="text-xs text-muted">{lot.address}</p>}
              {osmFacts(lot) && <p className="text-xs text-muted">{osmFacts(lot)}</p>}
              {Number.isFinite(lot.km) && <p className="text-xs font-bold text-warn">{lot.km < 10 ? lot.km.toFixed(2) : Math.round(lot.km)} km</p>}
            </div>
            <a href={directions([lot.lat, lot.lon])} target="_blank" rel="noreferrer" aria-label={`Dẫn đường đến ${lot.name}`}
              className="shrink-0 rounded-xl border border-cyan/30 bg-tint p-2.5">
              <Navigation className="size-4" aria-hidden />
            </a>
          </li>
        ))}
      </ul>
    </div>
  )
}
