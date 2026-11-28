import { formatBRL, multiplyCents, parseBRL, percentChange } from './money'

const nbsp = (s: string) => s.replace(/ /g, ' ')

describe('money', () => {
  it('formata em reais', () => {
    expect(nbsp(formatBRL(123456))).toBe('R$ 1.234,56')
    expect(nbsp(formatBRL(5))).toBe('R$ 0,05')
  })
  it('interpreta valores digitados', () => {
    expect(parseBRL('1.234,56')).toBe(123456)
    expect(parseBRL('R$ 3,99')).toBe(399)
    expect(parseBRL('12,5')).toBe(1250)
    expect(parseBRL('10')).toBe(1000)
    expect(parseBRL('abc')).toBeNull()
    expect(parseBRL('')).toBeNull()
    expect(parseBRL('1,234')).toBeNull()
  })
  it('multiplica sem erro de ponto flutuante', () => {
    expect(multiplyCents(699, 1.235)).toBe(863) // 8,63265 → 8,63
    expect(multiplyCents(1990, 3)).toBe(5970)
  })
  it('calcula variação percentual', () => {
    expect(percentChange(110, 100)).toBeCloseTo(10)
    expect(percentChange(100, 0)).toBeNull()
  })
})
