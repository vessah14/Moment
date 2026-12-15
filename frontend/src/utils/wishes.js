import { siteUrl } from './seo'

export const WISH_MAX = 250
export const SIGNATURE_MAX = 24
export const SLUG_PATTERN = /^[a-z0-9][a-z0-9._-]{2,19}$/

// Année fêtée : celle qui vient, ou celle qui commence si on est déjà en janvier.
export function wishYear(now = new Date()) {
  return now.getMonth() === 0 ? now.getFullYear() : now.getFullYear() + 1
}

// Minuit à Douala (UTC+1) : 25 décembre ou 1er janvier.
export function wishTarget(theme, year = wishYear()) {
  return Date.parse(theme === 'noel' ? `${year - 1}-12-25T00:00:00+01:00` : `${year}-01-01T00:00:00+01:00`)
}

export function slugFromName(name) {
  return name.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '').slice(0, 16)
}

export const wishUrl = (slug) => `${siteUrl()}/v/${slug}`

// Nom du proche, écrit dans le lien (?pour=Marie). N'importe qui peut modifier un lien :
// des lettres seulement, ni adresse web ni numéro sur la page du propriétaire.
export const RECIPIENT_MAX = 30
export function cleanRecipient(raw) {
  const name = (raw ?? '').normalize('NFC').replace(/’/g, "'").replace(/\s+/g, ' ').trim()
  return name.length <= RECIPIENT_MAX && /^\p{L}[\p{L}\p{M}' -]*$/u.test(name) ? name : ''
}
export const personalWishUrl = (slug, name) => `${wishUrl(slug)}?pour=${encodeURIComponent(name).replace(/'/g, '%27')}`

export const shortWishUrl = (slug) => wishUrl(slug).replace(/^https?:\/\//, '')

// Idées proposées par le bouton 🎲 (textes à traduire, {year} à remplacer).
export const WISH_IDEAS = {
  noel: [
    'Joyeux Noël ! Que ta maison soit pleine de rires et de bons plats 🎄',
    'Je te souhaite un Noël doux, entouré de ceux que tu aimes ❤️',
    "Merci d'être toi. Joyeux Noël, tu mérites le meilleur 🎁",
    "Que le Père Noël t'apporte tout ce que tu n'oses pas demander 😄",
    'Joyeux Noël ! Repose-toi bien, tu as assuré cette année ✨',
  ],
  nouvel_an: [
    'Bonne année {year} ! Santé, paix et réussite dans tous tes projets 🥂',
    'Que {year} te donne mille raisons de sourire ✨',
    "{year} sera ton année, j'y crois très fort. Bonne année ! 🎆",
    'Je te souhaite une année pleine de belles surprises 🎉',
    'Bonne année ! Que tous tes rêves se réalisent en {year} 🙏',
  ],
}

// Vœux adressés à une entreprise : vouvoiement.
export const BUSINESS_WISH_IDEAS = {
  noel: [
    'Joyeux Noël à toute votre équipe 🎄',
    'Merci pour votre accueil et votre sérieux. Très belles fêtes de Noël 🎁',
    'Je vous souhaite un Noël chaleureux, entourés de vos proches ❤️',
    'Joyeux Noël ! Vous avez bien mérité un peu de repos ✨',
  ],
  nouvel_an: [
    'Bonne année {year} à toute votre équipe 🥂',
    'Que {year} vous apporte de beaux projets et des clients fidèles ✨',
    'Merci pour votre travail cette année. Santé et réussite en {year} 🙏',
    'Je vous souhaite une année pleine de belles surprises 🎉',
  ],
}

// Couleurs proposées aux entreprises, assez foncées pour un texte blanc.
export const BRAND_COLORS = [
  ['#0E7C66', 'Vert'],
  ['#C8102E', 'Rouge'],
  ['#E2397E', 'Rose'],
  ['#1F4FD1', 'Bleu'],
  ['#B85F00', 'Orange'],
  ['#111111', 'Noir'],
]

const LOGO_SIDE = 512

// Logo réduit, en PNG pour garder la transparence. Une data URL tient dans le brouillon
// gardé pendant la connexion.
export async function readLogo(file) {
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    const scale = Math.min(1, LOGO_SIDE / Math.max(image.width, image.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(image.width * scale))
    canvas.height = Math.max(1, Math.round(image.height * scale))
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/png')
  } finally {
    URL.revokeObjectURL(url)
  }
}

// Sans fetch() : la politique de sécurité du site le refuse sur une data URL.
export function logoFile(dataUrl) {
  const bytes = Uint8Array.from(atob(dataUrl.split(',')[1]), (c) => c.charCodeAt(0))
  return new File([bytes], 'logo.png', { type: 'image/png' })
}

// ── Gardé sur ce téléphone ──────────────────────────────────────────────────────
export function readStored(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback
  } catch {
    return fallback
  }
}

export function store(key, value) {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // stockage indisponible (navigation privée) : rien n'est gardé
  }
}

// Identifiant tiré au hasard : permet de bloquer un expéditeur sans savoir qui il est.
let memoryDevice
export function deviceId() {
  memoryDevice ??= readStored('tbf_device', null)
  if (!memoryDevice) {
    memoryDevice = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('')
    store('tbf_device', memoryDevice)
  }
  return memoryDevice
}

const SENT_KEY = 'tbf_sent_wishes'
// 50 : nombre de vœux que l'API accepte de suivre en un appel.
export const readSentWishes = () => {
  const list = readStored(SENT_KEY, [])
  return Array.isArray(list) ? list.filter((w) => w?.token) : []
}
export const rememberSentWish = (wish) => store(SENT_KEY, [wish, ...readSentWishes()].slice(0, 50))
