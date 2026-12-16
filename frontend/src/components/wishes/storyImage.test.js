import { afterEach, describe, expect, it, vi } from 'vitest'
import { wishImage } from './storyImage'

function createCanvas() {
  const fills = []
  const gradients = []
  const ctx = {
    fillStyle: '',
    createLinearGradient: () => {
      const stops = []
      gradients.push(stops)
      return { addColorStop: (...stop) => stops.push(stop) }
    },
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
  return { canvas, fills, gradients }
}

async function renderWish(theme, color) {
  const { canvas, fills, gradients } = createCanvas()
  vi.stubGlobal('document', {
    fonts: { load: vi.fn().mockResolvedValue([]) },
    createElement: () => canvas,
  })

  await wishImage({
    theme,
    color,
    link: 'tbfmoment.com/v/franklin',
    wish: { message: 'Joyeux Noël', authorName: 'Franklin' },
  })

  return {
    ribbon: fills.find(({ args }) => args[0] === 470 && args[2] === 140 && args[3] === 44)?.fillStyle,
    background: gradients[0],
  }
}

afterEach(() => vi.unstubAllGlobals())

describe('couleur des images de vœux', () => {
  it('utilise le rose de marque pour le ruban si une couleur est choisie', async () => {
    await expect(renderWish('noel', '#E2397E')).resolves.toMatchObject({ ribbon: '#E2397E' })
  })

  it('utilise le rose pour le ruban de Noël par défaut', async () => {
    await expect(renderWish('noel', undefined)).resolves.toMatchObject({
      ribbon: '#E2397E',
      background: [[0, '#BE185D'], [1, '#240719']],
    })
  })

  it('utilise le bleu pour le ruban du Nouvel An par défaut', async () => {
    await expect(renderWish('nouvel_an', undefined)).resolves.toMatchObject({
      ribbon: '#3B82F6',
      background: [[0, '#1D4ED8'], [1, '#0B1020']],
    })
  })
})
