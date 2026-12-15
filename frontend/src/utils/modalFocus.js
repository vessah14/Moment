const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, audio[controls], video[controls], iframe, [tabindex]'

const isVisible = (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden'

// Dans un groupe de boutons radio, Tab ne s'arrête que sur celui qui est coché.
const isSkippedRadio = (el, all) =>
  el.type === 'radio' && !el.checked && all.some((o) => o.type === 'radio' && o.name === el.name && o.form === el.form && o.checked)

// Élément où envoyer le focus, ou null quand le navigateur peut avancer seul.
export function wrapTarget(items, active, backwards) {
  const index = items.indexOf(active)
  if (index === -1) return backwards ? items.at(-1) : items[0]
  if (backwards) return index === 0 ? items.at(-1) : null
  return index === items.length - 1 ? items[0] : null
}

// Une seule écoute pour toutes les fenêtres (aria-modal) : Tab tourne dans la dernière
// ouverte au lieu de passer à la page cachée derrière.
export function keepTabInModals() {
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Tab' || event.defaultPrevented) return
    const modal = [...document.querySelectorAll('[aria-modal="true"]')].filter(isVisible).at(-1)
    if (!modal) return
    const all = [...modal.querySelectorAll(FOCUSABLE)]
    const items = all.filter((el) => el.tabIndex >= 0 && isVisible(el) && !isSkippedRadio(el, all))
    const target = items.length ? wrapTarget(items, document.activeElement, event.shiftKey) : modal
    if (!target) {
      // Safari saute les liens et parfois les boutons : s'il est sorti quand même, on le ramène.
      setTimeout(() => {
        const active = document.activeElement
        if (modal.isConnected && active !== document.body && !modal.contains(active)) wrapTarget(items, active, event.shiftKey).focus()
      })
      return
    }
    event.preventDefault()
    target.focus()
  })
}
