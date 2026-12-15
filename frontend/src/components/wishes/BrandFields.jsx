import { useState } from 'react'
import { t } from '../../i18n'
import { BRAND_COLORS, readLogo } from '../../utils/wishes'

// Logo et couleur d'un lien d'entreprise. onLogo reçoit l'image réduite (data URL).
export default function BrandFields({ logo, color, disabled, onLogo, onColor }) {
  const [error, setError] = useState('')

  async function pick(event) {
    const file = event.target.files[0]
    event.target.value = ''
    if (!file) return
    setError('')
    try {
      onLogo(await readLogo(file))
    } catch {
      setError(t('Cette image ne peut pas être lue. Essayez un PNG ou un JPG.'))
    }
  }

  return (
    <div className="lv-card lv-brand">
      <label>
        <span className="lv-logo">{logo ? <img src={logo} alt="" /> : '+'}</span>
        <span>
          <b>{t("Logo de l'entreprise")}</b>
          <small>{t('PNG carré de préférence')}</small>
        </span>
        <input type="file" accept="image/png,image/jpeg,image/webp" disabled={disabled} onChange={pick} />
      </label>
      {error && <div className="lv-err" role="alert">{error}</div>}
      <div className="lv-colors" role="group" aria-label={t('Couleur')}>
        <small>{t('Couleur')}</small>
        {BRAND_COLORS.map(([value, name]) => (
          <button key={value} type="button" aria-label={t(name)} aria-pressed={color === value} disabled={disabled} style={{ background: value }} onClick={() => onColor(value)} />
        ))}
      </div>
    </div>
  )
}
