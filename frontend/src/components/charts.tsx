import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { KIND_LABEL } from '../lib/ai'
import type { Traffic } from '../lib/types'

// đã kiểm tra bằng validate_palette: #0e9fc4 / #7c6cf0 trên nền #0d1730
const IN = '#0e9fc4'
const OUT = '#7c6cf0'
const axis = { stroke: '#8d9dbd', fontSize: 12, tickLine: false, axisLine: false }
const tip = {
  contentStyle: { background: '#13203f', border: '1px solid #1f2f55', borderRadius: 8 },
  labelStyle: { color: '#e6edf7' }, itemStyle: { color: '#e6edf7' },
  cursor: { fill: 'rgba(148,163,184,.08)' },
}
const grid = <CartesianGrid stroke="#1f2f55" vertical={false} />
const box = (child: React.ReactElement, height = 260) => (
  <ResponsiveContainer width="100%" height={height} initialDimension={{ width: 600, height }}>{child}</ResponsiveContainer>
)
const empty = <p className="grid h-40 place-items-center text-muted">Chưa có lượt qua vạch trong khoảng này.</p>

export const hourLabel = (iso: string) => {
  const d = new Date(iso)
  return `${d.getDate()}/${d.getMonth() + 1} ${d.getHours()}h`
}

export function FlowChart({ hours }: { hours: Traffic['hours'] | undefined }) {
  if (!hours?.length) return empty
  return box(
    <BarChart data={hours.map((h) => ({ time: hourLabel(h.hour), vao: h.in, ra: h.out }))} barGap={2}>
      {grid}
      <XAxis dataKey="time" minTickGap={16} {...axis} />
      <YAxis width={40} allowDecimals={false} {...axis} />
      <Tooltip {...tip} />
      <Legend formatter={(v) => <span style={{ color: '#e6edf7' }}>{v}</span>} />
      <Bar isAnimationActive={false} dataKey="vao" name="Xe vào" fill={IN} radius={[4, 4, 0, 0]} maxBarSize={28} />
      <Bar isAnimationActive={false} dataKey="ra" name="Xe ra" fill={OUT} radius={[4, 4, 0, 0]} maxBarSize={28} />
    </BarChart>,
  )
}

export function KindChart({ kinds }: { kinds: Traffic['kinds'] | undefined }) {
  if (!kinds?.length) return empty
  return box(
    <BarChart data={kinds.map((k) => ({ kind: KIND_LABEL[k.kind] ?? k.kind, count: k.count }))} layout="vertical">
      <XAxis type="number" hide />
      <YAxis type="category" dataKey="kind" width={64} {...axis} />
      <Tooltip {...tip} />
      <Bar isAnimationActive={false} dataKey="count" name="Lượt qua vạch" fill={IN} radius={[0, 4, 4, 0]} barSize={18} />
    </BarChart>, 200,
  )
}

export const OccupancyChart = ({ data }: { data: { time: string; percent: number }[] }) => box(
  <BarChart data={data}>
    {grid}
    <XAxis dataKey="time" minTickGap={24} {...axis} />
    <YAxis width={40} domain={[0, 100]} unit="%" {...axis} />
    <Tooltip {...tip} />
    <Bar isAnimationActive={false} dataKey="percent" name="Tỷ lệ lấp đầy" fill={IN} radius={[4, 4, 0, 0]} />
  </BarChart>,
)
