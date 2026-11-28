import type { MeasureUnit } from '../../types/domain'

/** Converte a unidade comercial impressa na NFC-e para as unidades do app. */
export function mapNfceUnit(raw: string): MeasureUnit {
  const u = raw.trim().toUpperCase().replace(/\./g, '')
  if (['KG', 'KGS', 'KILO', 'QUILO'].includes(u)) return 'kg'
  if (['G', 'GR', 'GRS', 'GRAMA', 'GRAMAS'].includes(u)) return 'g'
  if (['L', 'LT', 'LTS', 'LITRO', 'LITROS'].includes(u)) return 'l'
  if (u === 'ML') return 'ml'
  return 'un' // UN, UND, UNID, PC, PCT, CX, FD, DZ, BD...
}
