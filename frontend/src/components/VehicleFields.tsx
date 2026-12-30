import { VEHICLES, type VehicleOffer } from '../lib/vehicles'

/** Ô nhập số chỗ và giá cho ô tô, xe máy; dùng ở đăng ký chủ bãi và cài đặt bãi. */
export default function VehicleFields({ offer = {} }: { offer?: VehicleOffer }) {
  const field = (name: keyof VehicleOffer, label: string, max: number) => (
    <label className="grid gap-1 text-xs font-semibold">{label}
      <input name={name} type="number" min={0} max={max} step={max > 100000 ? 1000 : 1} inputMode="numeric"
        defaultValue={offer[name] ?? ''} className="w-full min-w-0" />
    </label>
  )
  return (
    <>
      {VEHICLES.map(([kind, title]) => (
        <fieldset key={kind} className="grid grid-cols-3 items-end gap-2 rounded-2xl border border-line p-3">
          <legend className="px-1 font-semibold">{title}</legend>
          {field(`${kind}Slots`, `Số chỗ ${title.toLowerCase()}`, 100000)}
          {field(`${kind}Overnight`, `Giá qua đêm ${title.toLowerCase()} (đ)`, 100000000)}
          {field(`${kind}Monthly`, `Giá theo tháng ${title.toLowerCase()} (đ)`, 100000000)}
        </fieldset>
      ))}
    </>
  )
}

/** Đọc các ô trên từ form; ô trống là null. */
export function readOffer(data: FormData): Required<VehicleOffer> {
  const number = (name: string) => (data.get(name) ? Number(data.get(name)) : null)
  return {
    carSlots: number('carSlots'), carOvernight: number('carOvernight'), carMonthly: number('carMonthly'),
    motoSlots: number('motoSlots'), motoOvernight: number('motoOvernight'), motoMonthly: number('motoMonthly'),
  }
}
