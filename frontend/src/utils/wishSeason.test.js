import { describe, expect, it } from 'vitest'
import { wishSeason } from './wishSeason'

describe('wishSeason', () => {
  it('passe de Noël à la nouvelle année après le 25 décembre, puis disparaît', () => {
    expect(wishSeason(new Date(2026, 10, 30))).toBeNull()
    expect(wishSeason(new Date(2026, 11, 1)).id).toBe('noel')
    expect(wishSeason(new Date(2026, 11, 25, 23, 59)).id).toBe('noel')
    expect(wishSeason(new Date(2026, 11, 26))).toMatchObject({ id: 'nouvel-an', year: 2027 })
    expect(wishSeason(new Date(2027, 0, 15))).toMatchObject({ id: 'nouvel-an', year: 2027 })
    expect(wishSeason(new Date(2027, 0, 16))).toBeNull()
  })
})
