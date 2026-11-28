import { areComparable, parsePackageFromName, pricePerBaseUnit } from './units'

describe('units', () => {
  it('normaliza preço por kg e litro', () => {
    expect(pricePerBaseUnit(2590, 5, 'kg')).toEqual({ price: 518, base: 'kg' })
    expect(pricePerBaseUnit(1899, 500, 'g')).toEqual({ price: 3798, base: 'kg' })
    expect(pricePerBaseUnit(249, 500, 'ml')).toEqual({ price: 498, base: 'l' })
  })
  it('não compara embalagens de naturezas diferentes', () => {
    expect(areComparable('g', 'kg')).toBe(true)
    expect(areComparable('ml', 'kg')).toBe(false)
  })
  it('extrai embalagem do nome sem adivinhar', () => {
    expect(parsePackageFromName('ARROZ TIO J 5KG')).toEqual({ size: 5, unit: 'kg' })
    expect(parsePackageFromName('CAFE 500G')).toEqual({ size: 500, unit: 'g' })
    expect(parsePackageFromName('LEITE 1,5 LT')).toEqual({ size: 1.5, unit: 'l' })
    expect(parsePackageFromName('BANANA PRATA')).toBeNull()
  })
  it('rejeita embalagem inválida', () => {
    expect(() => pricePerBaseUnit(100, 0, 'kg')).toThrow()
  })
})
