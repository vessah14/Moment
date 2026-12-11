import { describe, expect, it } from 'vitest'
import { SLUG_PATTERN, slugFromName, wishTarget, wishYear } from './wishes'

describe('liens de vœux', () => {
  it('vise le prochain minuit de fête, à l’heure de Douala', () => {
    expect(wishYear(new Date(2026, 11, 11))).toBe(2027)
    expect(wishYear(new Date(2027, 0, 5))).toBe(2027)
    expect(new Date(wishTarget('noel', 2027)).toISOString()).toBe('2026-12-24T23:00:00.000Z')
    expect(new Date(wishTarget('nouvel_an', 2027)).toISOString()).toBe('2026-12-31T23:00:00.000Z')
  })

  it('propose une adresse valide à partir du prénom', () => {
    expect(slugFromName('Mr Descapo')).toBe('mrdescapo')
    expect(slugFromName('Grâce-Éléonore de la Fontaine')).toMatch(SLUG_PATTERN)
    expect(slugFromName('😀')).toBe('')
  })
})
