import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { isAuthenticated } from '../api/client'
import { checkWishSlug, createWishPage, getMyWishes, uploadWishLogo } from '../api/wishes'
import BrandFields from '../components/wishes/BrandFields'
import FestivePage from '../components/wishes/FestivePage'
import { routeSeo } from '../data/seoRoutes'
import { t } from '../i18n'
import { loginPathForReturnPath, rememberReturnPath } from '../utils/returnPath'
import { siteUrl, useSeo } from '../utils/seo'
import { BRAND_COLORS, readSentWishes, readStored, shortWishUrl, SLUG_PATTERN, slugFromName, store } from '../utils/wishes'
import { wishSeason } from '../utils/wishSeason'

const DRAFT_KEY = 'tbf_wish_draft'

// /voeux : prénom, fête, adresse, et le lien est prêt. Le compte n'est demandé qu'à la fin ;
// la saisie est gardée sur le téléphone pendant la connexion ou l'inscription.
export default function WishLinkCreate() {
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  const [form, setForm] = useState(() => ({
    name: '',
    slug: '',
    theme: wishSeason()?.id === 'nouvel-an' ? 'nouvel_an' : 'noel',
    isBusiness: false,
    color: BRAND_COLORS[0][0],
    logo: null,
    ...readStored(DRAFT_KEY, {}),
  }))
  const [slugEdited, setSlugEdited] = useState(() => form.slug !== slugFromName(form.name))
  const [availability, setAvailability] = useState(null)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  useSeo(routeSeo('/voeux', siteUrl()))

  const { name, slug, theme, isBusiness, color, logo } = form
  const noel = theme === 'noel'
  const from = new URLSearchParams(search).get('depuis')
  const change = (patch) => setForm((current) => ({ ...current, ...patch }))

  // Un compte n'a qu'un lien : s'il existe déjà, on ouvre la boîte.
  useEffect(() => {
    if (!isAuthenticated()) return
    getMyWishes()
      .then((mine) => mine.page && navigate('/mes-voeux', { replace: true }))
      .catch(() => {})
  }, [navigate])

  useEffect(() => {
    setAvailability(null)
    if (!SLUG_PATTERN.test(slug)) return undefined
    let cancelled = false
    const timer = setTimeout(() => {
      checkWishSlug(slug)
        .then((result) => !cancelled && setAvailability(result))
        .catch(() => {})
    }, 350)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [slug])

  async function handleSubmit(event) {
    event.preventDefault()
    if (!name.trim()) return setError(isBusiness ? t("Indiquez le nom de l'entreprise.") : t('Indique ton prénom.'))
    if (!SLUG_PATTERN.test(slug)) return setError(t('3 à 20 caractères : lettres minuscules, chiffres, point ou tiret.'))
    if (!isAuthenticated()) {
      store(DRAFT_KEY, form)
      const returnPath = `${pathname}${search}`
      rememberReturnPath(returnPath)
      return navigate(loginPathForReturnPath(returnPath))
    }
    setError('')
    setSaving(true)
    try {
      await createWishPage({ displayName: name.trim(), slug, theme, isBusiness, color: isBusiness ? color : null })
      store(DRAFT_KEY, null)
      // Le lien existe déjà : si le logo ne passe pas, il se remet depuis « Mes vœux ».
      const logoFailed = isBusiness && logo && (await uploadWishLogo(logo).then(() => false, () => true))
      navigate(`/mes-voeux?nouveau=1${logoFailed ? '&logo=echec' : ''}`, { replace: true })
    } catch (err) {
      setError(t(err.message))
      setSaving(false)
    }
  }

  return (
    <FestivePage theme={theme}>
      <div className="lv-hero">
        <div className="lv-script">{noel ? t('Joyeux Noël') : t('Bonne année')}</div>
        <h1 className="lv-title">{isBusiness ? t('Recevez les vœux de vos clients, anonymes ou signés') : t('Reçois des vœux de tes proches, anonymes ou signés')}</h1>
      </div>
      {from && <p className="lv-note">{t("Tu viens d'envoyer un vœu à @{name}. À ton tour d'en recevoir 🎁", { name: from })}</p>}
      <form onSubmit={handleSubmit} className="lv-form lv-create-form">
        <div className="lv-seg" role="group" aria-label={t('Fête')}>
          <button type="button" aria-pressed={noel} onClick={() => change({ theme: 'noel' })}>🎄 {t('Noël')}</button>
          <button type="button" aria-pressed={!noel} onClick={() => change({ theme: 'nouvel_an' })}>🥂 {t('Nouvel An')}</button>
        </div>
        <div className="lv-seg" role="group" aria-label={t('Pour qui')}>
          <button type="button" aria-pressed={!isBusiness} onClick={() => change({ isBusiness: false })}>🙋 {t('Pour moi')}</button>
          <button type="button" aria-pressed={isBusiness} onClick={() => change({ isBusiness: true })}>🏢 {t('Entreprise')}</button>
        </div>
        <input
          className="lv-input"
          maxLength={40}
          autoComplete={isBusiness ? 'organization' : 'given-name'}
          aria-label={isBusiness ? t("Nom de l'entreprise") : t('Ton prénom')}
          placeholder={isBusiness ? t("Nom de l'entreprise") : t('Ton prénom')}
          value={name}
          onChange={(e) => change({ name: e.target.value, ...(slugEdited ? {} : { slug: slugFromName(e.target.value) }) })}
        />
        {isBusiness && <BrandFields logo={logo} color={color} disabled={saving} onLogo={(value) => change({ logo: value })} onColor={(value) => change({ color: value })} />}
        <label className="lv-linkbox lv-slug">
          <small translate="no">{shortWishUrl('')}</small>
          <input
            aria-label={t('Adresse de ton lien')}
            maxLength={20}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck="false"
            placeholder="prenom"
            value={slug}
            onChange={(e) => {
              setSlugEdited(true)
              change({ slug: e.target.value.toLowerCase().replace(/[^a-z0-9._-]/g, '') })
            }}
          />
          <span aria-hidden="true">{availability ? (availability.available ? '✅' : '❌') : ''}</span>
        </label>
        {availability?.available === false && <p className="lv-note" role="status">{t(availability.reason)}</p>}
        {error && <div className="lv-err" role="alert">{error}</div>}
        <button type="submit" className="lv-send" disabled={saving}>{saving ? t('Création…') : t('Créer mon lien 🎁')}</button>
      </form>
      <ol className="lv-steps">
        <li><i>1</i>{t("Crée ton lien en 10 secondes, c'est gratuit.")}</li>
        <li><i>2</i>{t('Mets-le en statut WhatsApp, en story Instagram ou TikTok.')}</li>
        <li><i>3</i>{t('Reçois les vœux de tes proches et republie tes préférés.')}</li>
      </ol>
      {readSentWishes().length > 0 && <Link className="lv-link" to="/mes-voeux/envoyes">{t('📬 Suivre mes vœux envoyés')}</Link>}
      <Link className="lv-link" to="/">TBF MOMENT · Create. Connect. Celebrate.</Link>
    </FestivePage>
  )
}
