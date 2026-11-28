import type { Receipt } from '../types/domain'

/**
 * Impressão digital de uma nota: mesmo estabelecimento, mesma data e mesmo total.
 * Quando a chave de acesso da NFC-e estiver disponível (Etapa 2), ela terá prioridade.
 */
export function receiptFingerprint(r: Pick<Receipt, 'storeId' | 'purchasedAt' | 'total'>): string {
  return `${r.storeId}|${r.purchasedAt}|${r.total}`
}

/** Retorna as notas existentes que parecem ser a mesma compra. */
export function findPossibleDuplicates(
  candidate: Pick<Receipt, 'storeId' | 'purchasedAt' | 'total'> & { id?: string },
  existing: Receipt[],
): Receipt[] {
  const fp = receiptFingerprint(candidate)
  return existing.filter((r) => r.id !== candidate.id && receiptFingerprint(r) === fp)
}
