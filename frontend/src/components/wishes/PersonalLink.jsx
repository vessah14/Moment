import { useState } from 'react'
import { t } from '../../i18n'
import { cleanRecipient, personalWishUrl, RECIPIENT_MAX } from '../../utils/wishes'

// Les vœux du propriétaire au nom d'un proche : le nom voyage dans le lien, rien n'est enregistré.
export default function PersonalLink({ page, onCopy, onClose }) {
  const [typed, setTyped] = useState('')
  const name = cleanRecipient(typed)
  const url = personalWishUrl(page.slug, name)
  const text = page.isBusiness
    ? t('{name}, nos vœux pour vous 🎁 {url}', { name, url })
    : t('{name}, mes vœux pour toi 🎁 Ouvre et réponds-moi : {url}', { name, url })

  return (
    <div className="lv-form">
      <h2 className="lv-title">{t('Au nom d’un proche 💛')}</h2>
      <p className="lv-note">{page.isBusiness ? t('La personne verra son nom en haut de vos vœux.') : t('Ton proche verra son nom en haut de tes vœux.')}</p>
      <input
        className="lv-input"
        maxLength={RECIPIENT_MAX}
        autoComplete="off"
        autoCapitalize="words"
        aria-label={t('Nom de la personne')}
        placeholder={t('Ex. Marie, Tonton Paul')}
        value={typed}
        onChange={(e) => setTyped(e.target.value)}
      />
      {typed.trim() && !name && <div className="lv-err" role="alert">{t('Seulement des lettres, sans chiffre ni lien.')}</div>}
      {name && (
        <>
          <div className="lv-card lv-greeting">
            <div>
              <b className="lv-for" translate="no">{t('Pour {name},', { name })}</b>
              <p translate="no">{page.greeting}</p>
            </div>
          </div>
          <a className="lv-big" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer">
            {t('Envoyer à {name} sur WhatsApp', { name })}
          </a>
          <button type="button" className="lv-ghost" onClick={() => onCopy(url)}>{t('Copier ce lien')}</button>
          <button type="button" className="lv-link" onClick={() => setTyped('')}>{t('Une autre personne')}</button>
        </>
      )}
      <button type="button" className="lv-ghost" onClick={onClose}>{t('Fermer')}</button>
    </div>
  )
}
