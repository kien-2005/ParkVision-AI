import CameraPicker, { AiOff } from '../components/CameraPicker'
import { Badge, Card, CardTitle, PageHeader } from '../components/ui'
import { KIND_LABEL, loadAi, STATE_LABEL, type VehicleState } from '../lib/ai'
import { usePolling } from '../lib/usePolling'

export default function Video() {
  // img không báo lỗi khi luồng hình đứng lại, nên phải hỏi AI đều đặn
  const { data, error } = usePolling(loadAi, 2000, [])
  const off = !!error || (data?.ok === false && !data.loading)
  const status = data?.ok ? data.status : undefined
  const slots = Object.values(status?.slots ?? {})

  return (
    <>
      <PageHeader title="Camera trực tiếp" subtitle="Hình đã được AI phân tích: khung xe, ID, quỹ đạo và vạch đếm">
        {data && <CameraPicker cameras={data.cameras} current={data.camera} />}
      </PageHeader>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <Card className="p-3">
          <div className="mb-3 flex items-center justify-between px-1">
            <span className="font-medium">{data?.cameras.find((c) => c.id === data.camera)?.name ?? 'Camera'}</span>
            {off ? <Badge tone="red" dot>Mất tín hiệu</Badge>
              : data?.loading ? <Badge tone="amber" dot>Đang chuyển</Badge>
                : data ? <Badge tone="green" dot>Trực tiếp</Badge> : <Badge>Đang kết nối</Badge>}
          </div>
          {!error && data?.loading
            ? <p className="grid aspect-video place-items-center rounded-xl bg-black text-muted">Đang chuyển camera…</p>
            : off
              ? <AiOff />
              : data
                ? <img src={`/ai/stream?camera=${data.camera}`} alt="Video phân tích" className="w-full rounded-xl bg-black" />
                : <p className="grid aspect-video place-items-center rounded-xl bg-black text-muted">Đang kết nối…</p>}
          <p className="mt-3 px-1 text-xs text-muted">Khung xe xanh: đang chạy. Vàng: dừng. Xám: đỗ. Ô đỗ xanh lá: trống, đỏ: có xe. Vạch vàng là vạch đếm.</p>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardTitle>Xe trong khung</CardTitle>
            {Object.entries(status?.vehicles ?? {}).map(([kind, states]) => (
              <div key={kind} className="mb-3">
                <div className="mb-1 font-medium">{KIND_LABEL[kind] ?? kind}</div>
                <div className="flex flex-wrap gap-1.5">
                  {Object.entries(states).map(([state, n]) => (
                    <Badge key={state} tone={state === 'moving' ? 'cyan' : state === 'stopped' ? 'amber' : 'slate'}>
                      {STATE_LABEL[state as VehicleState]}: {n}
                    </Badge>
                  ))}
                </div>
              </div>
            ))}
            {!status && <p className="text-muted">Chưa có số liệu.</p>}
          </Card>
          <Card>
            <CardTitle>Vạch đếm</CardTitle>
            {Object.entries(status?.totals ?? {}).map(([line, t]) => (
              <div key={line} className="flex justify-between"><span className="text-muted">{line}</span>
                <span className="tabular-nums">Vào {t.in} · Ra {t.out}</span></div>
            ))}
            <p className="mt-2 text-xs text-muted">Đếm từ lúc AI mở camera này.</p>
          </Card>
          {slots.length > 0 && (
            <Card>
              <CardTitle>Ô đỗ</CardTitle>
              <div className="flex gap-2">
                <Badge tone="green" dot>Trống: {slots.filter((s) => s === 0).length}</Badge>
                <Badge tone="red" dot>Có xe: {slots.filter((s) => s === 1).length}</Badge>
              </div>
            </Card>
          )}
        </div>
      </div>
    </>
  )
}
