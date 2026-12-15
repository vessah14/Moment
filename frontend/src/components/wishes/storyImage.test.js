import { afterEach, describe, expect, it, vi } from 'vitest'
import { wishImage } from './storyImage'

function createCanvas() {
  const fills = []
  const ctx = {
    fillStyle: '',
    createLinearGradient: () => ({ addColorStop: vi.fn() }),
    fillRect(...args) {
      fills.push({ args, fillStyle: this.fillStyle })
    },
    fillText: vi.fn(),
    measureText: (value) => ({ width: value.length * 20 }),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    quadraticCurveTo: vi.fn(),
    arcTo: vi.fn(),
    closePath: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    arc: vi.fn(),
    ellipse: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
    translate: vi.fn(),
    rotate: vi.fn(),
  }
  const canvas = { getContext: () => ctx }
  return { canvas, fills }
}

async function renderChristmasWish(color) {
  const { canvas, fills } = createCanvas()
  vi.stubGlobal('document', {
    fonts: { load: vi.fn().mockResolvedValue([]) },
    createElement: () => canvas,
  })

  await wishImage({
    theme: 'noel',
    color,
    link: 'tbfmoment.com/v/franklin',
    wish: { message: 'Joyeux Noël', authorName: 'Franklin' },
  })

  return fills.find(({ args }) => args[0] === 470 && args[2] === 140 && args[3] === 44)?.fillStyle
}

afterEach(() => vi.unstubAllGlobals())

describe('couleur des images de vœux', () => {
  it('utilise le rose de marque pour le ruban si une couleur est choisie', async () => {
    await expect(renderChristmasWish('#E2397E')).resolves.toBe('#E2397E')
  })

  it('utilise le rose pour le ruban de Noël par défaut', async () => {
    await expect(renderChristmasWish(undefined)).resolves.toBe('#E2397E')
  })
})
