import { centsToDecimal, toCsv } from './csv'

describe('csv', () => {
  it('escapa campos e usa ;', () => {
    expect(toCsv([['a;b', 'c"d', 1]])).toBe('﻿"a;b";"c""d";1')
  })
  it('formata decimais com vírgula', () => {
    expect(centsToDecimal(123456)).toBe('1234,56')
  })
})
