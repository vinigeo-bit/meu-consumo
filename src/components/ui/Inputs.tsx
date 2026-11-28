import { useEffect, useState, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from 'react'
import { parseBrNumber } from '../../lib/text'

export const fieldClass =
  'h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-100 disabled:bg-slate-50'

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-slate-600">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
    </label>
  )
}

export function TextInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${fieldClass} ${props.className ?? ''}`} />
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`${fieldClass} ${props.className ?? ''}`} />
}

type NumProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> & { decimals: number }

/** Campo numérico em formato brasileiro (vírgula decimal); confirma o valor ao sair do campo. */
function DecimalInput({ value, onCommit, decimals, ...rest }: NumProps & { value: number; onCommit: (n: number) => void }) {
  const fmt = (n: number) => n.toLocaleString('pt-BR', { minimumFractionDigits: decimals === 2 ? 2 : 0, maximumFractionDigits: decimals })
  const [text, setText] = useState(fmt(value))
  useEffect(() => setText(fmt(value)), [value]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <input
      {...rest}
      inputMode="decimal"
      value={text}
      onChange={(e) => setText(e.target.value)}
      onFocus={(e) => e.target.select()}
      onBlur={() => {
        const n = parseBrNumber(text)
        if (n === null || n < 0) setText(fmt(value))
        else {
          const rounded = Number(n.toFixed(decimals))
          onCommit(rounded)
          setText(fmt(rounded))
        }
      }}
      className={`${fieldClass} tabular text-right ${rest.className ?? ''}`}
    />
  )
}

/** Valor em reais; recebe e devolve centavos. */
export function MoneyInput({ cents, onChange, ...rest }: Omit<NumProps, 'decimals'> & { cents: number; onChange: (c: number) => void }) {
  return <DecimalInput {...rest} decimals={2} value={cents / 100} onCommit={(n) => onChange(Math.round(n * 100))} />
}

export function QuantityInput({ value, onChange, ...rest }: Omit<NumProps, 'decimals'> & { value: number; onChange: (n: number) => void }) {
  return <DecimalInput {...rest} decimals={3} value={value} onCommit={onChange} />
}
