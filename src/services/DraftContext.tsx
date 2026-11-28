import { createContext, useContext, useState, type ReactNode } from 'react'
import type { ReceiptDraft } from '../lib/draft'

/** Nota em conferência (ainda não gravada). Vive só na memória. */
const DraftContext = createContext<{ draft: ReceiptDraft | null; setDraft: (d: ReceiptDraft | null) => void } | null>(null)

export function DraftProvider({ children, initial = null }: { children: ReactNode; initial?: ReceiptDraft | null }) {
  const [draft, setDraft] = useState<ReceiptDraft | null>(initial)
  return <DraftContext.Provider value={{ draft, setDraft }}>{children}</DraftContext.Provider>
}

export function useDraft() {
  const ctx = useContext(DraftContext)
  if (!ctx) throw new Error('useDraft deve ser usado dentro de <DraftProvider>')
  return ctx
}
