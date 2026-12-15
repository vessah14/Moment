import { useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { mediaUrl } from '../api/client'
import { getPublicWishPage, reportWishPage, sendWish } from '../api/wishes'
import FestivePage, { CountdownChip } from '../components/wishes/FestivePage'
import { wishInvite } from '../components/wishes/storyImage'
import { t } from '../i18n'
import { useSeo } from '../utils/seo'
import { BUSINESS_WISH_IDEAS, cleanRecipient, readSentWishes, rememberSentWish, SIGNATURE_MAX, WISH_IDEAS, WISH_MAX, wishYear } from '../utils/wishes'

const initials = (name) => name.split(/\s+/).map((part) => [...part][0] ?? '').join('').slice(0, 2).toUpperCase()

// Page ouverte par les proches (/v/{pseudo}) : un vœu signé ou anonyme, sans compte.
export default function WishPage() {
  const { slug } = useParams()
  const [params] = useSearchParams()
  // ?minuit=test : minuit simulé 12 secondes après l'ouverture.
  const [midnight] = useState(() => (params.get('minuit') === 'test' ? Date.now() + 12_000 : undefined))
  const recipient = cleanRecipient(params.get('pour'))
  const [page, setPage] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [message, setMessage] = useState('')
  const [signed, setSigned] = useState(false)
  const [author, setAuthor] = useState('')
  const [idea, setIdea] = useState(0)
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  const [report, setReport] = useState('')
  const field = useRef(null)
  useSeo({
    title: page ? t(page.isBusiness ? 'Envoyez vos vœux à {name}' : 'Envoie tes vœux à {name}', { name: page.displayName }) : t('Lien de vœux'),
    path: `/v/${slug}`,
    noindex: true,
  })

  useEffect(() => {
    let cancelled = false
    setPage(null)
    setLoadError('')
    getPublicWishPage(slug)
      .then((data) => {
        if (cancelled) return
        setPage(data)
        setSigned(data.isBusiness)
      })
      .catch((err) => !cancelled && setLoadError(err.status === 404 ? t("Ce lien de vœux n'existe pas ou n'est plus ouvert.") : t(err.message)))
    return () => {
      cancelled = true
    }
  }, [slug])

  if (loadError)
    return (
      <FestivePage>
        <h1 className="lv-title">{t('Oups…')}</h1>
        <p className="lv-note" role="alert">{loadError}</p>
        <Link className="lv-big" to="/voeux">{t('Créer mon lien de vœux')} 🎁</Link>
      </FestivePage>
    )
  if (!page)
    return (
      <FestivePage>
        <p className="lv-note" role="status">{t('Chargement…')}</p>
      </FestivePage>
    )

  const name = page.displayName
  const business = page.isBusiness
  const noel = page.theme === 'noel'
  const year = wishYear()
  const sentCount = readSentWishes().length

  async function handleSubmit(event) {
    event.preventDefault()
    const text = message.trim()
    if (text.length < 3) return setError(business ? t('Écrivez quelques mots pour votre vœu.') : t('Écris quelques mots pour ton vœu.'))
    if (signed && !author.trim())
      return setError(business ? t('Indiquez votre prénom, ou choisissez « Anonyme ».') : t('Indique ton prénom, ou choisis « Anonyme ».'))
    setError('')
    setSending(true)
    try {
      const { token } = await sendWish(slug, { message: text, authorName: signed ? author.trim() : null })
      rememberSentWish({ token, slug: page.slug, name, message: text, signed })
      setMessage('')
      setSent(true)
    } catch (err) {
      setError(err.status === 404 ? t("Ce lien de vœux n'existe pas ou n'est plus ouvert.") : t(err.message))
    } finally {
      setSending(false)
    }
  }

  async function handleReport() {
    try {
      await reportWishPage(slug)
      setReport(t("Merci, l'équipe TBF MOMENT va vérifier."))
    } catch (err) {
      setReport(t(err.message))
    }
  }

  const CardTitle = page.greeting ? 'h2' : 'h1'
  const createLink = (
    <Link className="lv-big" to={`/voeux?depuis=${encodeURIComponent(page.slug)}`}>
      {business ? t('👉 Créez votre propre lien de vœux') : t('👉 Crée ton propre lien de vœux')}
    </Link>
  )

  if (sent)
    return (
      <FestivePage theme={page.theme} midnight={midnight}>
        <div className="lv-ok" role="status">
          <div className="check" aria-hidden="true">✓</div>
          <h1 className="lv-title">{t('Vœu envoyé !')}</h1>
          <p className="lv-note">
            {signed
              ? t('{name} va le recevoir.', { name })
              : business
                ? t("{name} va le recevoir. Sans savoir que c'est vous 🤫", { name })
                : t("{name} va le recevoir. Sans savoir que c'est toi 🤫", { name })}
          </p>
          <p className="lv-note">
            {business
              ? t("👀 Vous verrez quand {name} l'aura lu, et si vous recevez un merci 🙏", { name })
              : t("👀 Tu verras quand {name} l'aura lu, et si tu reçois un merci 🙏", { name })}
          </p>
          <Link className="lv-link" to="/mes-voeux/envoyes">{business ? t('Suivre mon message') : t('Suivre mon vœu')}</Link>
        </div>
        {createLink}
        <p className="lv-note">{business ? t('Mettez-le en statut et découvrez ce que vos proches vous souhaitent.') : t('Mets-le en statut et découvre ce que tes proches te souhaitent.')}</p>
        <button type="button" className="lv-ghost" onClick={() => setSent(false)}>{t('Envoyer un autre vœu')}</button>
      </FestivePage>
    )

  return (
    <FestivePage theme={page.theme} midnight={midnight}>
      <CountdownChip theme={page.theme} midnight={midnight} />
      {page.greeting && (
        <>
          <article className="lv-card lv-greeting">
            {page.greetingPhotoUrl && <img src={mediaUrl(page.greetingPhotoUrl)} alt={t('Photo de {name}', { name })} />}
            <div>
              <h1>{noel ? t('Les vœux de Noël de {name}', { name }) : t('Les vœux de {name} pour {year}', { name, year })}</h1>
              {recipient && <b className="lv-for" translate="no">{t('Pour {name},', { name: recipient })}</b>}
              <p translate="no">{page.greeting}</p>
              <span className="lv-script" translate="no">{name}</span>
            </div>
          </article>
          <button type="button" className="lv-ghost" onClick={() => field.current.focus()}>{business ? t('💌 Nous répondre') : t('💌 Lui répondre')}</button>
        </>
      )}
      {sentCount > 0 && (
        <Link className="lv-tile" to="/mes-voeux/envoyes">
          <b className="lv-grow"><span aria-hidden="true">📬 </span>{t('Mes vœux envoyés ({n})', { n: sentCount })}</b>
          <span aria-hidden="true">›</span>
        </Link>
      )}
      <form onSubmit={handleSubmit} className="lv-form">
        <div className="lv-card">
          <div className="lv-head" style={page.color ? { background: `linear-gradient(100deg, ${page.color}, #0B0F1E)` } : undefined}>
            <div className={`lv-ava ${page.logoUrl ? 'logo' : ''}`} aria-hidden="true" translate="no">
              {page.logoUrl ? <img src={mediaUrl(page.logoUrl)} alt="" /> : initials(name)}
            </div>
            <CardTitle>
              <small translate="no">{business ? name : `@${page.slug}`}</small>
              <b>{wishInvite(page.theme, business, year)}</b>
            </CardTitle>
          </div>
          <div className="lv-body">
            <textarea
              ref={field}
              aria-label={business ? t('Votre message') : t('Ton vœu')}
              maxLength={WISH_MAX}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={business ? t('Écrivez votre message…') : noel ? t('Écris ton vœu de Noël…') : t('Écris ton vœu pour {year}…', { year })}
            />
            <span className="lv-count">{message.length}/{WISH_MAX}</span>
            <button
              type="button"
              className="lv-dice"
              aria-label={t('Une idée de vœu')}
              onClick={() => {
                const ideas = (business ? BUSINESS_WISH_IDEAS : WISH_IDEAS)[page.theme]
                setMessage(t(ideas[idea % ideas.length], { year }))
                setIdea(idea + 1)
              }}
            >
              🎲
            </button>
          </div>
        </div>
        <div className="lv-seg" role="group" aria-label={t('Signature')}>
          <button type="button" aria-pressed={!signed} onClick={() => setSigned(false)}>🤫 {t('Anonyme')}</button>
          <button type="button" aria-pressed={signed} onClick={() => setSigned(true)}>✍️ {t('Signé')}</button>
        </div>
        {signed && (
          <input
            className="lv-input"
            maxLength={SIGNATURE_MAX}
            autoComplete="given-name"
            aria-label={business ? t('Votre prénom (et entreprise)') : t('Ton prénom')}
            placeholder={business ? t('Votre prénom (et entreprise)') : t('Ton prénom')}
            value={author}
            onChange={(e) => setAuthor(e.target.value)}
          />
        )}
        {error && <div className="lv-err" role="alert">{error}</div>}
        <button type="submit" className="lv-send" disabled={sending}>{sending ? t('Envoi…') : t('Envoyer 🎁')}</button>
        <p className="lv-note">
          {business
            ? signed ? t('{name} verra votre prénom.', { name }) : t('🔒 Anonyme : {name} ne saura pas qui a écrit.', { name })
            : signed ? t('{name} verra ton prénom.', { name }) : t("🔒 Anonyme : {name} ne saura pas que c'est toi.", { name })}
        </p>
        <p className="lv-note">{business ? t('💌 Votre message va seulement à {name} : il ne s’affiche pas ici.', { name }) : t('💌 Ton vœu va seulement à {name} : il ne s’affiche pas ici.', { name })}</p>
      </form>
      {createLink}
      {report ? (
        <p className="lv-note" role="status">{report}</p>
      ) : (
        <button type="button" className="lv-link" onClick={handleReport}>{t('Signaler cette page')}</button>
      )}
    </FestivePage>
  )
}
