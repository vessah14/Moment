// Saison des vœux : Noël du 1er au 25 décembre, puis Nouvel An jusqu'au 15 janvier.
// Hors saison : null (la pastille de l'accueil disparaît toute seule).
export function wishSeason(now = new Date()) {
  const month = now.getMonth()
  const day = now.getDate()
  if (month === 11 && day <= 25) return { id: 'noel', emoji: '🎄' }
  if (month === 11) return { id: 'nouvel-an', emoji: '🎆', year: now.getFullYear() + 1 }
  if (month === 0 && day <= 15) return { id: 'nouvel-an', emoji: '🎆', year: now.getFullYear() }
  return null
}
