import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatBRL } from '../../lib/money'
import { formatDate } from '../../lib/date'

export interface PriceSeriesPoint {
  date: string
  [storeId: string]: number | string
}

export function PriceLine({
  data,
  series,
  unitLabel,
}: {
  data: PriceSeriesPoint[]
  series: { key: string; name: string; color: string }[]
  unitLabel: string
}) {
  return (
    <div className="h-52">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="#e2e8f0" />
          <XAxis dataKey="date" tickFormatter={(d: string) => formatDate(d).slice(0, 5)} fontSize={11} stroke="#64748b" tickLine={false} />
          <YAxis domain={[(min: number) => Math.floor(min * 0.9), (max: number) => Math.ceil(max * 1.05)]} tickFormatter={(v: number) => (v / 100).toFixed(2).replace('.', ',')} fontSize={11} stroke="#64748b" width={44} tickLine={false} axisLine={false} />
          <Tooltip
            labelFormatter={(d: string) => formatDate(d)}
            formatter={(v: number, name: string) => [`${formatBRL(v)}${unitLabel}`, name]}
          />
          <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
          {series.map((s) => (
            <Line key={s.key} dataKey={s.key} name={s.name} stroke={s.color} strokeWidth={2} dot={{ r: 3 }} connectNulls type="monotone" />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

export const STORE_COLORS = ['#0f766e', '#b45309', '#7c3aed', '#0369a1', '#db2777']
