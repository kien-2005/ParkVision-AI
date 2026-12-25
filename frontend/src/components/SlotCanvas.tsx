import type { MouseEvent } from 'react'
import type { DrawnSlot } from '../lib/slots'

type Props = {
  image: string | null
  slots: DrawnSlot[]
  onClick?: (event: MouseEvent<HTMLDivElement>) => void
}

const center = (points: [number, number][], axis: 0 | 1) =>
  points.reduce((sum, p) => sum + p[axis], 0) / points.length

/** Đa giác theo phần trăm khung hình, phủ lên ảnh nền. */
export default function SlotCanvas({ image, slots, onClick }: Props) {
  return (
    <div className="canvas" data-testid="canvas" onClick={onClick}>
      {image ? <img src={image} alt="Khung hình camera" draggable={false} /> : <div className="blank" />}
      <svg viewBox="0 0 100 100" preserveAspectRatio="none">
        {slots.map((slot) => (
          <polygon key={slot.code} className={slot.status} points={slot.polygon.join(' ')} />
        ))}
      </svg>
      {slots.map((slot) => (
        <span key={slot.code} className="slot-label"
          style={{ left: `${center(slot.polygon, 0)}%`, top: `${center(slot.polygon, 1)}%` }}>
          {slot.code}
        </span>
      ))}
    </div>
  )
}
