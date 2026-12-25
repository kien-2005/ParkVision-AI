import { Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { MOCK_FLOW, MOCK_KINDS } from '../lib/mock'

// đã kiểm tra bằng validate_palette: #0e9fc4 / #7c6cf0 trên nền #0d1730
const IN = '#0e9fc4'
const OUT = '#7c6cf0'
const axis = { stroke: '#8d9dbd', fontSize: 12, tickLine: false, axisLine: false }
const tip = {
  contentStyle: { background: '#13203f', border: '1px solid #1f2f55', borderRadius: 8 },
  labelStyle: { color: '#e6edf7' }, itemStyle: { color: '#e6edf7' },
  cursor: { stroke: '#8d9dbd', fill: 'rgba(148,163,184,.08)' },
}
const grid = <CartesianGrid stroke="#1f2f55" vertical={false} />
const box = (child: React.ReactElement, height = 260) => (
  <ResponsiveContainer width="100%" height={height} initialDimension={{ width: 600, height }}>{child}</ResponsiveContainer>
)

export const FlowChart = () => box(
  <AreaChart data={MOCK_FLOW}>
    {grid}
    <XAxis dataKey="hour" {...axis} />
    <YAxis width={32} {...axis} />
    <Tooltip {...tip} />
    <Legend formatter={(v) => <span style={{ color: '#e6edf7' }}>{v}</span>} />
    <Area dataKey="vao" name="Xe vào" stroke={IN} strokeWidth={2} fill={IN} fillOpacity={0.12} />
    <Area dataKey="ra" name="Xe ra" stroke={OUT} strokeWidth={2} fill={OUT} fillOpacity={0.12} />
  </AreaChart>,
)

export const KindChart = () => box(
  <BarChart data={MOCK_KINDS} layout="vertical">
    <XAxis type="number" hide />
    <YAxis type="category" dataKey="kind" width={64} {...axis} />
    <Tooltip {...tip} />
    <Bar dataKey="count" name="Số lượt" fill={IN} radius={[0, 4, 4, 0]} barSize={18} />
  </BarChart>, 200,
)

export const OccupancyChart = ({ data }: { data: { time: string; percent: number }[] }) => box(
  <BarChart data={data}>
    {grid}
    <XAxis dataKey="time" minTickGap={24} {...axis} />
    <YAxis width={40} domain={[0, 100]} unit="%" {...axis} />
    <Tooltip {...tip} />
    <Bar dataKey="percent" name="Tỷ lệ lấp đầy" fill={IN} radius={[4, 4, 0, 0]} />
  </BarChart>,
)
