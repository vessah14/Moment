// Ciel animé des pages de vœux : neige (Noël) ou confettis et feux d'artifice (Nouvel An).
const COLORS = ['#F5C451', '#E2397E', '#6C4BF4', '#FF7A3D', '#FFFFFF', '#3DD68C']

const reducedMotion = () =>
  matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.reducedMotion === 'true'

export class SkyFx {
  constructor(canvas, theme) {
    this.canvas = canvas
    this.ctx = canvas.getContext('2d')
    this.snow = theme === 'noel'
    // Au-delà de 2, le dessin coûte cher sur les petits téléphones sans se voir.
    this.dpr = Math.min(window.devicePixelRatio || 1, 2)
    this.sparks = []
    this.ticks = 0
    this.fireworkEvery = 90
    this.flakes = Array.from({ length: this.snow ? 80 : 60 }, (_, i) => ({
      x: Math.random(),
      y: Math.random(),
      r: this.snow ? 0.8 + Math.random() * 2.2 : 3 + Math.random() * 4,
      speed: 0.0006 + Math.random() * 0.0014,
      drift: Math.random() * 6,
      angle: Math.random() * 6,
      color: COLORS[i % COLORS.length],
    }))
    this.observer = new ResizeObserver(() => this.fit())
    this.observer.observe(canvas)
    this.fit()
    this.frame = this.frame.bind(this)
    if (!reducedMotion()) this.raf = requestAnimationFrame(this.frame)
  }

  fit() {
    this.canvas.width = Math.max(1, this.canvas.clientWidth * this.dpr)
    this.canvas.height = Math.max(1, this.canvas.clientHeight * this.dpr)
  }

  burst(x = this.canvas.width * (0.1 + Math.random() * 0.8), y = this.canvas.height * (0.08 + Math.random() * 0.3)) {
    if (!this.raf) return
    const color = COLORS[Math.floor(Math.random() * 5)]
    for (let k = 0; k < 50; k++) {
      const angle = (Math.PI * 2 * k) / 50
      const speed = (1 + Math.random() * 2.6) * this.dpr
      this.sparks.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 1, color })
    }
  }

  frame() {
    const { ctx, canvas, dpr } = this
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    for (const f of this.flakes) {
      f.y += f.speed
      f.drift += 0.01
      f.angle += 0.05
      if (f.y > 1) f.y = -0.02
      const x = (f.x + Math.sin(f.drift) * 0.012) * canvas.width
      const y = f.y * canvas.height
      if (this.snow) {
        ctx.beginPath()
        ctx.arc(x, y, f.r * dpr, 0, 7)
        ctx.fillStyle = 'rgba(255,255,255,.8)'
        ctx.fill()
      } else {
        ctx.save()
        ctx.translate(x, y)
        ctx.rotate(f.angle)
        ctx.fillStyle = f.color
        ctx.globalAlpha = 0.75
        ctx.fillRect((-f.r * dpr) / 2, (-f.r * dpr) / 4, f.r * dpr, (f.r * dpr) / 2)
        ctx.restore()
      }
    }
    if (!this.snow && this.ticks++ % this.fireworkEvery === 0) this.burst()
    this.sparks = this.sparks.filter((p) => {
      p.x += p.vx
      p.y += p.vy
      p.vy += 0.035 * dpr
      p.vx *= 0.985
      p.life -= 0.013
      ctx.globalAlpha = Math.max(p.life, 0)
      ctx.fillStyle = p.color
      ctx.beginPath()
      ctx.arc(p.x, p.y, 1.6 * dpr, 0, 7)
      ctx.fill()
      return p.life > 0
    })
    ctx.globalAlpha = 1
    this.raf = requestAnimationFrame(this.frame)
  }

  destroy() {
    cancelAnimationFrame(this.raf)
    this.observer.disconnect()
  }
}
