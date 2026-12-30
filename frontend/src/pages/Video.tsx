import CameraPicker, { AiOff } from '../components/CameraPicker'
import { Badge, Card, CardTitle, PageHeader } from '../components/ui'
import { KIND_LABEL, STATE_LABEL, type VehicleState } from '../lib/ai'
import { api } from '../lib/api'
import { useMonitor } from '../lib/monitor'
import type { Status } from '../lib/types'
import { usePolling } from '../lib/usePolling'

export default function Video() {
  const m = useMonitor()
  const { ai, serverId } = m
  const slotViews = usePolling(
    () => serverId === undefined ? Promise.resolve(null) : api<Status>('/api/status').catch(() => null), 3000, [serverId]).data
  // img không báo lỗi khi luồng hình đứng lại, nên phải hỏi AI đều đặn
  const off = !m.hidden && serverId === undefined && (ai === null || !!m.aiError || (ai?.ok === false && !ai.loading))
  const loading = !m.hidden && !!ai?.loading
  const picture = serverId === undefined
    ? ai?.ok && !m.hidden ? `/ai/stream?camera=${ai.camera}` : undefined
    : m.live.frame
  const slots = serverId === undefined
    ? Object.values(m.status?.slots ?? {}).map((s) => s === 1)
    : (slotViews?.slots ?? []).filter((s) => s.cameraId === serverId && s.status !== 'UNKNOWN').map((s) => s.status === 'OCCUPIED')

  return (
    <>
      <PageHeader title="Camera trực tiếp" subtitle="Hình đã được AI phân tích: khung xe, ID, quỹ đạo và vạch đếm">
        <CameraPicker options={m.options} value={m.value} onChange={m.choose} />
      </PageHeader>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <Card className="p-3">
          <div className="mb-3 flex items-center justify-between px-1">
            <span className="font-medium">{m.name ?? 'Camera'}</span>
            {off ? <Badge tone="red" dot>Mất tín hiệu</Badge>
              : loading && serverId === undefined ? <Badge tone="amber" dot>Đang chuyển</Badge>
                : picture ? <Badge tone="green" dot>Trực tiếp</Badge> : <Badge>Đang chờ hình</Badge>}
          </div>
          {m.noCamera
            ? <p className="grid aspect-video place-items-center rounded-xl bg-black p-6 text-center text-muted">
                Bãi của bạn chưa có camera. Thêm camera và nguồn video ở trang Cài đặt.
              </p>
            : serverId === undefined && loading
              ? <p className="grid aspect-video place-items-center rounded-xl bg-black text-muted">Đang chuyển camera…</p>
            : off
              ? <AiOff />
              : picture
                ? <img src={picture} alt="Video phân tích" className="w-full rounded-xl bg-black" />
                : (
                  <p className="grid aspect-video place-items-center rounded-xl bg-black p-6 text-center text-muted">
                    {m.ready
                      ? 'Chưa nhận được hình của camera này. AI chỉ gửi camera đang phân tích (service.py --push).'
                      : 'Đang kết nối…'}
                  </p>
                )}
          <p className="mt-3 px-1 text-xs text-muted">Khung xe xanh: đang chạy. Vàng: dừng. Xám: đỗ. Ô đỗ xanh lá: trống, đỏ: có xe. Vạch vàng là vạch đếm.</p>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardTitle>Xe trong khung</CardTitle>
            {Object.entries(m.counts).map(([kind, states]) => (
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
            {!m.vehicles && <p className="text-muted">Chưa có số liệu.</p>}
          </Card>
          <Card>
            <CardTitle>Vạch đếm</CardTitle>
            {Object.entries(m.totals ?? {}).map(([line, t]) => (
              <div key={line} className="flex justify-between"><span className="text-muted">{line}</span>
                <span className="tabular-nums">Vào {t.in} · Ra {t.out}</span></div>
            ))}
            <p className="mt-2 text-xs text-muted">Đếm từ lúc AI mở camera này.</p>
          </Card>
          {slots.length > 0 && (
            <Card>
              <CardTitle>Ô đỗ</CardTitle>
              <div className="flex gap-2">
                <Badge tone="green" dot>Trống: {slots.filter((o) => !o).length}</Badge>
                <Badge tone="red" dot>Có xe: {slots.filter(Boolean).length}</Badge>
              </div>
            </Card>
          )}
        </div>
      </div>
    </>
  )
}
