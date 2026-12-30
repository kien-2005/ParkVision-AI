import { LocateFixed } from 'lucide-react'
import { useState } from 'react'
import VehicleFields from '../components/VehicleFields'

/** Thông tin bãi chủ bãi khai khi đăng ký. */
export default function OwnerLotFields() {
  const [at, setAt] = useState<[number, number]>()
  const [note, setNote] = useState('')

  function locate() {
    if (!navigator.geolocation) return setNote('Trình duyệt này không lấy được vị trí.')
    setNote('Đang lấy vị trí…')
    navigator.geolocation.getCurrentPosition(
      (p) => { setAt([p.coords.latitude, p.coords.longitude]); setNote('Đã ghim vị trí bãi.') },
      () => setNote('Không lấy được vị trí, admin sẽ ghim giúp bạn.'),
      { timeout: 10000 },
    )
  }

  return (
    <>
      <label className="grid gap-1.5 font-semibold">Tên bãi
        <input name="lotName" required maxLength={100} placeholder="Bãi xe Trần Duy Hưng" className="w-full rounded-xl! py-3! text-base" />
      </label>
      <label className="grid gap-1.5 font-semibold">Địa chỉ bãi
        <input name="address" required maxLength={200} placeholder="Số nhà, đường, phường, Hà Nội" className="w-full rounded-xl! py-3! text-base" />
      </label>
      <div>
        <button type="button" className="flex items-center gap-2 rounded-full! px-4!" onClick={locate}>
          <LocateFixed className="size-4" aria-hidden />Tôi đang ở bãi, ghim vị trí này
        </button>
        {note && <p role="status" className="mt-1 text-xs text-muted">{note}</p>}
        <input type="hidden" name="latitude" value={at?.[0] ?? ''} />
        <input type="hidden" name="longitude" value={at?.[1] ?? ''} />
      </div>
      <VehicleFields />
      <p className="-mt-2 text-xs text-muted">Loại xe nào có chỗ thì nhập ít nhất một giá: qua đêm hoặc theo tháng.</p>
    </>
  )
}
