import { describe, expect, it } from 'vitest'
import { wrapTarget } from './modalFocus'

describe('wrapTarget', () => {
  const items = ['fermer', 'champ', 'valider']

  it('revient au début après le dernier élément, et à la fin avant le premier', () => {
    expect(wrapTarget(items, 'valider', false)).toBe('fermer')
    expect(wrapTarget(items, 'fermer', true)).toBe('valider')
  })

  it('laisse le navigateur avancer au milieu', () => {
    expect(wrapTarget(items, 'champ', false)).toBeNull()
    expect(wrapTarget(items, 'champ', true)).toBeNull()
  })

  it('ramène dans la fenêtre un focus resté dehors', () => {
    expect(wrapTarget(items, 'page', false)).toBe('fermer')
    expect(wrapTarget(items, 'page', true)).toBe('valider')
  })

  it('reste sur place avec un seul élément', () => {
    expect(wrapTarget(['seul'], 'seul', false)).toBe('seul')
  })
})
