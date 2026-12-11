import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { stopWishAlerts } from '../api/wishes'
import FestivePage from '../components/wishes/FestivePage'
import { t } from '../i18n'
import { useSeo } from '../utils/seo'

// Lien « Ne plus recevoir ces e-mails ». Un bouton à confirmer : les antivirus des
// messageries ouvrent les liens tout seuls et couperaient les alertes.
export default function WishAlertsOff() {
  const [params] = useSearchParams()
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')
  useSeo({ title: t('Alertes de vœux'), path: '/mes-voeux/alertes', noindex: true })

  async function stop() {
    setBusy(true)
    setError('')
    try {
      await stopWishAlerts(params.get('jeton') ?? '')
      setDone(true)
    } catch (err) {
      setError(err.status === 404 || err.status === 400 ? t("Ce lien n'est plus valable. Coupe les alertes depuis « Mes vœux ».") : t(err.message))
    } finally {
      setBusy(false)
    }
  }

  return (
    <FestivePage>
      <h1 className="lv-title">{t('Alertes de vœux')}</h1>
      {done ? (
        <p className="lv-note" role="status">{t("C'est fait : tu ne recevras plus d'e-mail quand un vœu arrive.")}</p>
      ) : (
        <>
          <p className="lv-note">{t("Ne plus recevoir d'e-mail quand de nouveaux vœux arrivent ?")}</p>
          {error && <div className="lv-err" role="alert">{error}</div>}
          <button type="button" className="lv-send" disabled={busy} onClick={stop}>{t('Couper les alertes')}</button>
        </>
      )}
      <Link className="lv-ghost" to="/mes-voeux">{t('Ouvrir mes vœux')}</Link>
    </FestivePage>
  )
}
