import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import { formatBRL } from '../../lib/money'

const formatPercent = (ratio: number) => `${Math.round(ratio * 100)}%`

export interface Slice {
  name: string
  value: number
  color: string
}

/** Rosca com legenda em lista (mais legível no celular que legenda do gráfico). */
export function CategoryDonut({ data, showValues = false }: { data: Slice[]; showValues?: boolean }) {
  const total = data.reduce((a, d) => a + d.value, 0)
  return (
    <div className={showValues ? 'flex flex-col items-center gap-4' : 'flex items-center gap-4'}>
      <div className="size-36 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="name" innerRadius="62%" outerRadius="100%" paddingAngle={2} stroke="none">
              {data.map((d) => <Cell key={d.name} fill={d.color} />)}
            </Pie>
            <Tooltip formatter={(v: number) => formatBRL(v)} />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <ul className={`min-w-0 space-y-1.5 text-sm ${showValues ? 'w-full' : 'flex-1'}`}>
        {data.map((d) => (
          <li key={d.name} className="flex items-center gap-2">
            <span className="size-2.5 shrink-0 rounded-full" style={{ background: d.color }} aria-hidden />
            <span className="truncate text-slate-700">{d.name}</span>
            {showValues && <span className="tabular ml-auto text-slate-700">{formatBRL(d.value)}</span>}
            <span className={`tabular w-10 text-right text-slate-500 ${showValues ? '' : 'ml-auto'}`}>{formatPercent(total ? d.value / total : 0)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
