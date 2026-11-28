import type { ReactNode } from 'react'

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <div>
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className="tabular mt-0.5 text-xl font-bold">{value}</p>
      {hint && <div className="mt-0.5 text-xs">{hint}</div>}
    </div>
  )
}
