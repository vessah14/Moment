// Images verticales 1080 × 1920 à publier en statut WhatsApp, story Instagram ou TikTok,
// dessinées dans le navigateur : partager son lien, republier un vœu, récapitulatif.
import { t } from '../../i18n'
import { wishYear } from '../../utils/wishes'

const W = 1080
const H = 1920
const FONT = '"Geist", system-ui, sans-serif'
const SCRIPT = '"Great Vibes", cursive'
const GOLD = '#F5C451'
const CARD = '#FFF8EC'
const INK = '#2A1B4A'

const COLORS = {
  noel: { top: '#BE185D', bottom: '#240719', accent: '#E2397E' },
  nouvel_an: { top: '#1D4ED8', bottom: '#0B1020', accent: '#3B82F6' },
}

// Tirage répétable : le même fond à chaque image.
function random(seed) {
  let s = seed
  return () => (s = (s * 16807) % 2147483647) / 2147483647
}

function background(ctx, theme, color) {
  const gradient = ctx.createLinearGradient(0, 0, 0, H)
  gradient.addColorStop(0, color ?? COLORS[theme].top)
  gradient.addColorStop(1, color ? '#0B0F1E' : COLORS[theme].bottom)
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, W, H)
  const r = random(42)
  if (theme === 'noel') {
    ctx.fillStyle = '#fff'
    for (let i = 0; i < 140; i++) {
      ctx.globalAlpha = 0.35 + r() * 0.5
      ctx.beginPath()
      ctx.arc(r() * W, r() * H, 2 + r() * 6, 0, 7)
      ctx.fill()
    }
    ctx.globalAlpha = 1
    ctx.strokeStyle = '#1E3A2A'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.moveTo(0, 20)
    for (let x = 0; x < W; x += 180) ctx.quadraticCurveTo(x + 90, 110, x + 180, 20)
    ctx.stroke()
    const bulbs = ['#D7263D', GOLD, '#1E8E5A', '#6C4BF4', '#FF7A3D', '#4FC3F7']
    for (let x = 22, i = 0; x < W; x += 45, i++) {
      const p = (x % 180) / 180
      ctx.shadowColor = bulbs[i % 6]
      ctx.fillStyle = bulbs[i % 6]
      ctx.shadowBlur = 24
      ctx.beginPath()
      ctx.ellipse(x, 46 + 180 * p * (1 - p), 11, 18, 0, 0, 7)
      ctx.fill()
    }
    ctx.shadowBlur = 0
    return
  }
  const confetti = theme === 'noel'
    ? ['#F9A8D4', GOLD, '#FFFFFF', '#E2397E', '#FB7185', '#FFFFFF']
    : ['#93C5FD', GOLD, '#FFFFFF', '#2563EB', '#60A5FA', '#34D399']
  for (let i = 0; i < 120; i++) {
    ctx.save()
    ctx.globalAlpha = 0.8
    ctx.translate(r() * W, r() * H)
    ctx.rotate(r() * 6)
    ctx.fillStyle = confetti[i % 6]
    ctx.fillRect(-9, -4, 18, 8)
    ctx.restore()
  }
  ctx.lineWidth = 5
  ctx.globalAlpha = 0.85
  const fireworks = theme === 'noel'
    ? [[220, 200, GOLD], [860, 180, '#E2397E'], [960, 1440, '#FB7185'], [130, 1440, '#F9A8D4']]
    : [[220, 200, GOLD], [860, 180, '#60A5FA'], [960, 1440, '#2563EB'], [130, 1440, '#93C5FD']]
  for (const [cx, cy, color] of fireworks) {
    ctx.strokeStyle = color
    for (let k = 0; k < 18; k++) {
      const a = (Math.PI * 2 * k) / 18
      ctx.beginPath()
      ctx.moveTo(cx + Math.cos(a) * 30, cy + Math.sin(a) * 30)
      ctx.lineTo(cx + Math.cos(a) * 110, cy + Math.sin(a) * 110)
      ctx.stroke()
    }
  }
  ctx.globalAlpha = 1
}

// Découpe en lignes ; au-delà de max, la dernière se termine par « … ».
function wrap(ctx, value, width, max = Infinity) {
  const lines = []
  for (const paragraph of value.split('\n')) {
    let line = ''
    for (const word of paragraph.split(' ')) {
      const next = line ? `${line} ${word}` : word
      if (line && ctx.measureText(next).width > width) {
        lines.push(line)
        line = word
      } else line = next
    }
    lines.push(line)
  }
  return lines.length <= max ? lines : [...lines.slice(0, max - 1), `${lines[max - 1]}…`]
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function text(ctx, value, y, font, color, maxWidth = W - 120) {
  ctx.font = font
  ctx.fillStyle = color
  ctx.fillText(value, W / 2, y, maxWidth)
}

function footer(ctx, link, call) {
  text(ctx, call, 1600, `700 46px ${FONT}`, '#fff')
  ctx.font = `700 44px ${FONT}`
  const width = Math.min(ctx.measureText(link).width + 90, W - 80)
  roundRect(ctx, (W - width) / 2, 1640, width, 96, 48)
  ctx.fillStyle = GOLD
  ctx.fill()
  text(ctx, link, 1704, `700 44px ${FONT}`, '#2A1B00', width - 70)

  // Logo TBF Moment
  const [x, y, k] = [W / 2 - 150, 1786, 56 / 48]
  const gradient = ctx.createLinearGradient(x, y + 56, x + 56, y)
  gradient.addColorStop(0, '#FF7A3D')
  gradient.addColorStop(0.5, '#E2397E')
  gradient.addColorStop(1, '#6C4BF4')
  ctx.fillStyle = gradient
  ctx.beginPath()
  for (const [px, py] of [[6, 40], [6, 10], [24, 26], [42, 10], [42, 40], [34, 40], [34, 26], [24, 35], [14, 26], [14, 40]])
    ctx.lineTo(x + px * k, y + py * k)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = GOLD
  ctx.beginPath()
  ctx.arc(x + 39 * k, y + 8 * k, 4 * k, 0, 7)
  ctx.fill()
  ctx.textAlign = 'left'
  ctx.fillStyle = 'rgba(255,255,255,.85)'
  ctx.font = `800 34px ${FONT}`
  ctx.fillText('TBF MOMENT', W / 2 - 80, 1828)
}

// color : couleur de la marque (lien d'entreprise).
async function start(theme, color) {
  // Polices absentes (hors ligne) : celles du téléphone prennent le relais.
  await Promise.all([document.fonts.load('700 40px Geist'), document.fonts.load('40px "Great Vibes"')]).catch(() => {})
  const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H })
  const ctx = canvas.getContext('2d')
  background(ctx, theme, color)
  ctx.textAlign = 'center'
  return { canvas, ctx, accent: color ?? COLORS[theme].accent, noel: theme === 'noel', year: wishYear() }
}

// Titre de la carte : page d'envoi et image à partager.
export function wishInvite(theme, business, year) {
  if (business) return theme === 'noel' ? t('Envoyez-nous vos vœux de Noël 🎁') : t('Envoyez-nous vos vœux pour {year} 🥂', { year })
  return theme === 'noel' ? t('Envoie-moi un vœu de Noël 🎁') : t('Envoie-moi tes vœux pour {year} 🥂', { year })
}

const signatureLine = (wish) => (wish.authorName ? `— ${wish.authorName}` : `— ${t('Anonyme')} 🤫`)

export async function linkImage({ name, theme, link, business, color }) {
  const { canvas, ctx, noel, year } = await start(theme, color)
  text(ctx, noel ? t("C'EST BIENTÔT NOËL") : t('BIENTÔT {year}', { year }), 420, `600 40px ${FONT}`, GOLD)
  text(ctx, name, 560, `${name.length > 14 ? 80 : 110}px ${SCRIPT}`, '#fff')
  roundRect(ctx, 110, 650, W - 220, 600, 56)
  ctx.fillStyle = CARD
  ctx.fill()
  const font = `800 76px ${FONT}`
  ctx.font = font
  wrap(ctx, wishInvite(theme, business, year), W - 340)
    .forEach((line, i) => text(ctx, line, 820 + i * 92, font, INK))
  text(ctx, business ? t('On les lit tous ❤️') : t('anonyme… ou pas 👀'), 1140, `500 44px ${FONT}`, '#7A6A9A')
  text(ctx, '👇', 1440, `120px ${FONT}`, '#fff')
  footer(ctx, link, business ? t('Touchez le lien et écrivez-nous') : t('Touche le lien et écris-moi'))
  return canvas
}

// greeting : vœux du propriétaire à ses proches, au lieu d'un vœu reçu.
export async function wishImage({ wish, theme, link, business, color, greeting }) {
  const { canvas, ctx, accent, noel } = await start(theme, color)
  text(ctx, noel ? t('Joyeux Noël') : t('Bonne année'), 380, `120px ${SCRIPT}`, '#fff')
  const heading = greeting
    ? business ? t('NOS VŒUX POUR VOUS') : t('MES VŒUX POUR TOI')
    : business ? t('ON NOUS A ENVOYÉ CE VŒU') : t("ON M'A ENVOYÉ CE VŒU")
  text(ctx, heading, 500, `600 40px ${FONT}`, GOLD)
  // Un long vœu est écrit plus petit plutôt que coupé.
  let font, lines, step
  for (const size of [58, 50, 42]) {
    font = `600 ${size}px ${FONT}`
    ctx.font = font
    step = size * 1.3
    lines = wrap(ctx, `« ${wish.message} »`, W - 320)
    if (lines.length * step <= 700) break
  }
  lines = lines.length > 14 ? [...lines.slice(0, 13), `${lines[13]}…`] : lines
  const height = 200 + lines.length * step
  const y = Math.max(580, 1030 - height / 2)
  ctx.save()
  ctx.translate(W / 2, y + height / 2)
  ctx.rotate(-0.02)
  ctx.translate(-W / 2, -(y + height / 2))
  ctx.shadowColor = 'rgba(0,0,0,.45)'
  ctx.shadowBlur = 50
  ctx.shadowOffsetY = 20
  roundRect(ctx, 110, y, W - 220, height, 48)
  ctx.fillStyle = CARD
  ctx.fill()
  ctx.shadowBlur = 0
  ctx.shadowOffsetY = 0
  ctx.fillStyle = accent
  ctx.fillRect(W / 2 - 70, y - 22, 140, 44)
  lines.forEach((line, i) => text(ctx, line, y + 115 + i * step, font, INK, W - 280))
  text(ctx, signatureLine(wish), y + height - 45, `64px ${SCRIPT}`, accent, W - 280)
  ctx.restore()
  const call = greeting
    ? business ? t('Touchez le lien pour nous répondre') : t('Touche le lien pour me répondre')
    : business ? t('Vous aussi, envoyez-nous vos vœux') : t('Toi aussi, envoie-moi un vœu')
  footer(ctx, link, call)
  return canvas
}

export async function recapImage({ name, theme, link, wishes, favorite, color }) {
  const { canvas, ctx, accent, noel, year } = await start(theme, color)
  const total = wishes.length
  const signed = wishes.filter((w) => w.authorName).length
  text(ctx, noel ? t('MON NOËL EN VŒUX') : t('MON ANNÉE EN VŒUX'), 330, `600 40px ${FONT}`, GOLD)
  text(ctx, name, 450, `100px ${SCRIPT}`, '#fff')
  const gold = ctx.createLinearGradient(0, 520, 0, 800)
  gold.addColorStop(0, '#FFF1BF')
  gold.addColorStop(0.5, GOLD)
  gold.addColorStop(1, '#C98A1E')
  text(ctx, String(total), 790, `800 300px ${FONT}`, gold)
  const received = total > 1 ? t('vœux reçus') : t('vœu reçu')
  text(ctx, `${received} ${noel ? t('pour Noël 🎄') : t('pour {year} 🥂', { year })}`, 880, `700 56px ${FONT}`, '#fff')
  text(ctx, `🤫 ${t('anonymes : {n}', { n: total - signed })}   ·   ✍️ ${t('signés : {n}', { n: signed })}`, 960, `500 40px ${FONT}`, 'rgba(255,255,255,.8)')
  if (favorite) {
    const font = `600 46px ${FONT}`
    ctx.font = font
    const lines = wrap(ctx, `« ${favorite.message} »`, W - 360, 5)
    const height = 150 + lines.length * 62
    roundRect(ctx, 130, 1090, W - 260, height, 40)
    ctx.fillStyle = CARD
    ctx.fill()
    text(ctx, t('MON PRÉFÉRÉ ❤️'), 1072, `700 30px ${FONT}`, GOLD)
    lines.forEach((line, i) => text(ctx, line, 1170 + i * 62, font, INK, W - 320))
    text(ctx, signatureLine(favorite), 1060 + height, `52px ${SCRIPT}`, accent, W - 320)
  }
  footer(ctx, link, t("Merci à tous ! Il n'est pas trop tard 👇"))
  return canvas
}

// Feuille de partage du téléphone, ou téléchargement si elle n'existe pas.
export async function shareImage(canvas, name, message) {
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
  const file = new File([blob], `${name}.png`, { type: 'image/png' })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text: message })
      return 'shared'
    } catch (error) {
      if (error.name === 'AbortError') return 'cancelled'
    }
  }
  const url = URL.createObjectURL(blob)
  Object.assign(document.createElement('a'), { href: url, download: file.name }).click()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
  return 'downloaded'
}
