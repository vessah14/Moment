import { useState } from 'react'
import { mediaUrl } from '../../api/client'
import { deleteWishPhoto, updateWishPage, uploadWishPhoto } from '../../api/wishes'
import { t } from '../../i18n'
import { compressImage } from '../../utils/imageCompress'

// Limite de l'API ; au-delà, le message ne tient plus sur l'image à partager.
const GREETING_MAX = 400

// Vœux du propriétaire à ses proches, affichés en haut de son lien. onChange reçoit la page à jour.
export default function GreetingForm({ page, onChange, onSaved, onClose }) {
  const [message, setMessage] = useState(page.greeting ?? '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function attempt(action) {
    setError('')
    setBusy(true)
    try {
      return await action()
    } catch (err) {
      setError(t(err.message))
      return null
    } finally {
      setBusy(false)
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (!message.trim()) return setError(t('Écris ton message.'))
    const saved = await attempt(() => updateWishPage({ greeting: message }))
    if (saved) onSaved(saved)
  }

  async function pickPhoto(event) {
    const file = event.target.files[0]
    event.target.value = ''
    if (!file) return
    const saved = await attempt(async () => uploadWishPhoto(await compressImage(file)))
    if (saved) onChange(saved)
  }

  async function removePhoto() {
    const saved = await attempt(deleteWishPhoto)
    if (saved) onChange(saved)
  }

  async function removeAll() {
    const saved = await attempt(() => updateWishPage({ greeting: '' }))
    if (!saved) return
    onChange(saved)
    onClose()
  }

  return (
    <form onSubmit={handleSubmit} className="lv-form">
      <h2 className="lv-title">{t('Mes vœux à mes proches ✍️')}</h2>
      <p className="lv-note">{t('Ils les lisent en ouvrant ton lien, puis te répondent juste en dessous.')}</p>
      <div className="lv-card">
        <div className="lv-body">
          <textarea
            aria-label={t('Ton message')}
            maxLength={GREETING_MAX}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={page.theme === 'noel' ? t('Chers amis, je vous souhaite un très joyeux Noël…') : t('Chers amis, je vous souhaite une très belle année…')}
          />
          <span className="lv-count">{message.length}/{GREETING_MAX}</span>
        </div>
      </div>
      <div className="lv-card lv-brand">
        <label>
          <span className="lv-logo">{page.greetingPhotoUrl ? <img src={mediaUrl(page.greetingPhotoUrl)} alt="" /> : '📷'}</span>
          <span>
            <b>{page.greetingPhotoUrl ? t('Changer la photo') : t('Ajouter une photo')}</b>
            <small>{t('Facultatif')}</small>
          </span>
          <input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={pickPhoto} />
        </label>
        {page.greetingPhotoUrl && <button type="button" className="lv-remove" disabled={busy} onClick={removePhoto}>{t('Retirer la photo')}</button>}
      </div>
      {error && <div className="lv-err" role="alert">{error}</div>}
      <button type="submit" className="lv-send" disabled={busy}>{busy ? t('Envoi…') : t('Enregistrer mes vœux')}</button>
      {page.greeting && <button type="button" className="lv-link" disabled={busy} onClick={removeAll}>{t('Supprimer mes vœux')}</button>}
      <button type="button" className="lv-ghost" onClick={onClose}>{t('Fermer')}</button>
    </form>
  )
}
