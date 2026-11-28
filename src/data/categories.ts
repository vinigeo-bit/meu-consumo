import type { Category } from '../types/domain'

/** Categorias padrão — as mesmas que o setup() cria na aba "Categorias" da planilha. */
export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'cat-mercearia', name: 'Mercearia', color: '#0f766e' },
  { id: 'cat-hortifruti', name: 'Hortifrúti', color: '#65a30d' },
  { id: 'cat-carnes', name: 'Carnes e peixes', color: '#b45309' },
  { id: 'cat-laticinios', name: 'Laticínios e frios', color: '#0369a1' },
  { id: 'cat-padaria', name: 'Padaria', color: '#a16207' },
  { id: 'cat-bebidas', name: 'Bebidas', color: '#ca8a04' },
  { id: 'cat-limpeza', name: 'Limpeza', color: '#7c3aed' },
  { id: 'cat-higiene', name: 'Higiene e beleza', color: '#db2777' },
  { id: 'cat-farmacia', name: 'Farmácia', color: '#dc2626' },
  { id: 'cat-pet', name: 'Pet', color: '#0891b2' },
  { id: 'cat-casa', name: 'Casa e utilidades', color: '#475569' },
  { id: 'cat-outros', name: 'Outros', color: '#94a3b8' },
]

export const FALLBACK_CATEGORY_ID = 'cat-outros'
