import { useState } from 'react'
import { orderWishPrint } from '../../api/wishes'
import { t } from '../../i18n'
import { internationalNumber } from '../../utils/whatsapp'

const PRODUCTS = [
  { id: 'album', emoji: '📖', name: 'Album de vœux', detail: 'Tous tes vœux, mis en page' },
  { id: 'cadre_nfc', emoji: '🖼️', name: 'Cadre photo NFC', detail: "On le touche avec son téléphone : tes vœux s'ouvrent" },
  { id: 'tasse', emoji: '☕', name: 'Tasse personnalisée', detail: 'Ton vœu préféré' },
]
// Limite de l'API par demande.
const PRINT_MAX = 30

// Demande de devis d'impression : l'équipe répond sur WhatsApp (aucun prix affiché).
export default function PrintOrder({ wishes, onClose }) {
  const [product, setProduct] = useState('album')
  const [chosen, setChosen] = useState(() => wishes.slice(0, PRINT_MAX).map((w) => w.id))
  const [phone, setPhone] = useState('')
  const [city, setCity] = useState('')
  const [number, setNumber] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    if (!chosen.length) return setError(t('Choisis au moins un vœu.'))
    if (chosen.length > PRINT_MAX) return setError(t('Choisis 30 vœux au maximum.'))
    if (!internationalNumber(phone)) return setError(t('Indique un numéro WhatsApp valide.'))
    if (!city.trim()) return setError(t('Indique ta ville.'))
    setError('')
    setBusy(true)
    try {
      setNumber((await orderWishPrint({ product, wishIds: chosen, phone: phone.trim(), city: city.trim() })).number)
    } catch (err) {
      setError(t(err.message))
    } finally {
      setBusy(false)
    }
  }

  if (number)
    return (
      <div className="lv-ok" role="status">
        <div className="check" aria-hidden="true">✓</div>
        <h2 className="lv-title">{t('Demande {number} envoyée', { number })}</h2>
        <p className="lv-note">{t("L'équipe TBF DIGITAL te contacte sur WhatsApp pour le prix, l'aperçu et la livraison.")}</p>
        <button type="button" className="lv-ghost" onClick={onClose}>{t('Fermer')}</button>
      </div>
    )

  return (
    <form onSubmit={handleSubmit} className="lv-form" noValidate>
      <h2 className="lv-title">{t('Imprime tes vœux 🖨️')}</h2>
      <p className="lv-note">{t('Un souvenir à garder, fabriqué par TBF DIGITAL à Douala.')}</p>
      {PRODUCTS.map((p) => (
        <button key={p.id} type="button" aria-pressed={product === p.id} className={`lv-tile ${product === p.id ? 'new' : ''}`} onClick={() => setProduct(p.id)}>
          <span className="env" aria-hidden="true">{p.emoji}</span>
          <span className="lv-grow"><b>{t(p.name)}</b><small>{t(p.detail)}</small></span>
          {product === p.id && <span aria-hidden="true">✅</span>}
        </button>
      ))}
      <fieldset className="lv-choices">
        <legend>{t('Vœux à imprimer ({n}/{total})', { n: chosen.length, total: wishes.length })}</legend>
        {wishes.map((w) => (
          <label key={w.id}>
            <input
              type="checkbox"
              checked={chosen.includes(w.id)}
              onChange={(e) => setChosen((list) => (e.target.checked ? [...list, w.id] : list.filter((id) => id !== w.id)))}
            />
            <span translate="no">« {w.message.length > 70 ? `${w.message.slice(0, 70)}…` : w.message} »</span>
          </label>
        ))}
      </fieldset>
      <input className="lv-input" type="tel" autoComplete="tel" maxLength={24} aria-label={t('Ton numéro WhatsApp')} placeholder={t('Ton numéro WhatsApp')} value={phone} onChange={(e) => setPhone(e.target.value)} />
      <input className="lv-input" autoComplete="address-level2" maxLength={60} aria-label={t('Ta ville')} placeholder={t('Ta ville')} value={city} onChange={(e) => setCity(e.target.value)} />
      {error && <div className="lv-err" role="alert">{error}</div>}
      <button type="submit" className="lv-send" disabled={busy}>{busy ? t('Envoi…') : t('Demander mon devis')}</button>
      <button type="button" className="lv-ghost" onClick={onClose}>{t('Annuler')}</button>
    </form>
  )
}
