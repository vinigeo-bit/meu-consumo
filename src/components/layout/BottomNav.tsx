import { NavLink } from 'react-router-dom'
import { BarChart3, Home, QrCode, Receipt, Tags } from 'lucide-react'
import type { ComponentType } from 'react'

interface Item {
  to: string
  label: string
  icon: ComponentType<{ size?: number; 'aria-hidden'?: boolean }>
}

const left: Item[] = [
  { to: '/', label: 'Início', icon: Home },
  { to: '/notas', label: 'Notas', icon: Receipt },
]
const right: Item[] = [
  { to: '/precos', label: 'Preços', icon: Tags },
  { to: '/relatorios', label: 'Relatórios', icon: BarChart3 },
]

function Tab({ to, label, icon: Icon }: Item) {
  return (
    <NavLink
      to={to}
      end={to === '/'}
      className={({ isActive }) =>
        `flex flex-1 flex-col items-center gap-1 py-2 text-[11px] font-medium transition-colors ${
          isActive ? 'text-brand-700' : 'text-slate-500 hover:text-slate-800'
        }`
      }
    >
      <Icon size={22} aria-hidden />
      {label}
    </NavLink>
  )
}

export function BottomNav() {
  return (
    <nav
      aria-label="Navegação principal"
      className="pb-safe fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white/95 backdrop-blur"
    >
      <div className="mx-auto flex max-w-2xl items-end px-2">
        {left.map((i) => <Tab key={i.to} {...i} />)}
        <div className="flex flex-1 justify-center">
          <NavLink
            to="/capturar"
            aria-label="Ler nota fiscal"
            className="-mt-6 mb-1 flex size-16 items-center justify-center rounded-full bg-brand-700 text-white shadow-lg shadow-brand-700/30 ring-4 ring-slate-50 active:scale-95 transition"
          >
            <QrCode size={28} aria-hidden />
          </NavLink>
        </div>
        {right.map((i) => <Tab key={i.to} {...i} />)}
      </div>
    </nav>
  )
}
