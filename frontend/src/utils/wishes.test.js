import { describe, expect, it } from 'vitest'
import { cleanRecipient, personalWishUrl, SLUG_PATTERN, slugFromName, wishTarget, wishYear } from './wishes'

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

  it('accepte un nom dans le lien, mais ni adresse ni numéro', () => {
    for (const name of ['Marie', 'Tonton Paul', 'Anne-Éloïse', "N'Guessan"]) {
      expect(cleanRecipient(new URL(personalWishUrl('grace', name)).searchParams.get('pour'))).toBe(name)
    }
    expect(cleanRecipient('  Maman   chérie ')).toBe('Maman chérie')
    for (const bad of [null, '', '   ', 'site.com', 'http://x', '699112233', '<b>x</b>', 'a'.repeat(31)]) {
      expect(cleanRecipient(bad)).toBe('')
    }
  })
})
