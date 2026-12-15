import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { mediaUrl } from '../api/client'
import { blockWishAuthor, deleteWish, getMyWishes, markWishRead, reportWish, thankWish, updateWishPage, uploadWishLogo } from '../api/wishes'
import { ConfirmDialog } from '../components/ui/Dialog'
import BrandFields from '../components/wishes/BrandFields'
import FestivePage from '../components/wishes/FestivePage'
import GreetingForm from '../components/wishes/GreetingForm'
import PersonalLink from '../components/wishes/PersonalLink'
import PrintOrder from '../components/wishes/PrintOrder'
import { linkImage, recapImage, shareImage, wishImage, wishInvite } from '../components/wishes/storyImage'
import { locale, t } from '../i18n'
import { useSeo } from '../utils/seo'
import { readSentWishes, readStored, shortWishUrl, store, wishUrl, wishYear } from '../utils/wishes'

const FAVORITE_KEY = 'tbf_favorite_wish'
const REFRESH_MS = 30_000

const relative = new Intl.RelativeTimeFormat(locale, { numeric: 'auto', style: 'short' })
function timeAgo(iso) {
  const minutes = Math.round((Date.parse(iso) - Date.now()) / 60000)
  if (minutes > -1) return t("à l'instant")
  if (minutes > -60) return relative.format(minutes, 'minute')
  const hours = Math.round(minutes / 60)
  return hours > -24 ? relative.format(hours, 'hour') : relative.format(Math.round(hours / 24), 'day')
}

// Feuille par-dessus la page : Échap ou clic à côté pour fermer.
function Sheet({ label, onClose, children }) {
  const ref = useRef(null)
  const close = useRef(onClose)
  useEffect(() => {
    close.current = onClose
  })
  useEffect(() => {
    const previous = document.activeElement
    ref.current.focus()
    // Une confirmation ouverte par-dessus garde la touche Échap pour elle.
    const onKey = (e) => e.key === 'Escape' && !document.querySelector('[aria-modal="true"]:not(.lv-sheet)') && close.current()
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      previous?.focus?.()
    }
  }, [])
  return (
    <div ref={ref} tabIndex={-1} className="lv-sheet" role="dialog" aria-modal="true" aria-label={label} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="lv-sheet-in">{children}</div>
    </div>
  )
}

// /mes-voeux : la boîte du propriétaire du lien.
export default function MyWishes() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const isNew = params.get('nouveau') === '1'
  const [page, setPage] = useState(null)
  const [wishes, setWishes] = useState([])
  const [loadError, setLoadError] = useState('')
  const [sheet, setSheet] = useState(isNew ? { type: 'link' } : null) // link | wish (id) | recap | print | greet | greeting | person
  const [image, setImage] = useState(null)
  const [favoriteId, setFavoriteId] = useState(() => readStored(FAVORITE_KEY, null))
  const [confirm, setConfirm] = useState(null) // delete | block
  const [busy, setBusy] = useState(false)
  const [toast, setToast] = useState(() => (params.get('logo') === 'echec' ? t("Le logo n'est pas passé. Remettez-le en bas de cette page.") : ''))
  const sentCount = readSentWishes().length
  useSeo({ title: t('Mes vœux'), path: '/mes-voeux', noindex: true })

  useEffect(() => {
    let cancelled = false
    async function load(first) {
      if (!first && document.hidden) return
      try {
        const data = await getMyWishes()
        if (cancelled) return
        if (!data.page) return navigate('/voeux', { replace: true })
        setPage(data.page)
        setWishes(data.wishes)
      } catch (err) {
        if (first && !cancelled) setLoadError(t(err.message))
      }
    }
    load(true)
    const timer = setInterval(() => load(false), REFRESH_MS)
    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [navigate])

  useEffect(() => {
    if (!toast) return undefined
    const timer = setTimeout(() => setToast(''), 3000)
    return () => clearTimeout(timer)
  }, [toast])

  const opened = sheet?.type === 'wish' ? wishes.find((w) => w.id === sheet.id) : null
  const favorite = wishes.find((w) => w.id === favoriteId) ?? wishes.find((w) => w.authorName) ?? wishes[0]

  // Image de la feuille ouverte, préparée d'avance : le partage doit suivre le toucher.
  useEffect(() => {
    setImage(null)
    if (!page || !sheet) return undefined
    let cancelled = false
    const base = { name: page.displayName, theme: page.theme, link: shortWishUrl(page.slug), business: page.isBusiness, color: page.color }
    const draw = {
      link: () => linkImage(base),
      recap: () => recapImage({ ...base, wishes, favorite }),
      wish: () => opened && wishImage({ ...base, wish: opened }),
      greeting: () => wishImage({ ...base, wish: { message: page.greeting, authorName: page.displayName }, greeting: true }),
    }[sheet.type]
    draw?.()?.then((canvas) => !cancelled && setImage({ canvas, url: canvas.toDataURL('image/jpeg', 0.85) }))
    return () => {
      cancelled = true
    }
  }, [sheet, page?.slug]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!page)
    return (
      <FestivePage>
        {loadError ? (
          <>
            <div className="lv-err" role="alert">{loadError}</div>
            <button type="button" className="lv-ghost" onClick={() => window.location.reload()}>{t('Réessayer')}</button>
          </>
        ) : (
          <p className="lv-note" role="status">{t('Chargement…')}</p>
        )}
      </FestivePage>
    )

  const url = wishUrl(page.slug)
  const noel = page.theme === 'noel'
  const unread = wishes.filter((w) => !w.isRead).length
  const greetingText = page.isBusiness
    ? t('Nos vœux pour vous 🎁 {url}', { url })
    : t('Mes vœux pour toi 🎁 Ouvre et réponds-moi : {url}', { url })
  const shareText = page.isBusiness
    ? `${wishInvite(page.theme, true, wishYear())} ${url}`
    : noel
    ? t('Envoie-moi un vœu de Noël, anonyme ou pas 🎁 {url}', { url })
    : t('Envoie-moi tes vœux pour {year}, anonyme ou pas 🥂 {url}', { year: wishYear(), url })

  const patchWish = (id, patch) => setWishes((list) => list.map((w) => (w.id === id ? { ...w, ...patch } : w)))

  function closeSheet() {
    setSheet(null)
    if (isNew) setParams({}, { replace: true })
  }

  async function attempt(action) {
    setBusy(true)
    try {
      await action()
    } catch (err) {
      setToast(t(err.message))
    } finally {
      setBusy(false)
    }
  }

  async function copyLink(link = url) {
    try {
      await navigator.clipboard.writeText(link)
      setToast(t('Lien copié'))
    } catch {
      setToast(t('Copie impossible : sélectionne le lien pour le copier.'))
    }
  }

  function openWish(wish) {
    setSheet({ type: 'wish', id: wish.id })
    if (wish.isRead) return
    patchWish(wish.id, { isRead: true })
    // Sans gravité si l'appel échoue : le vœu redevient « nouveau » au prochain chargement.
    markWishRead(wish.id).catch(() => {})
  }

  const updatePage = (patch, message) =>
    attempt(async () => {
      setPage(await updateWishPage(patch))
      if (message) setToast(message)
    })

  const confirmRemoval = () =>
    attempt(async () => {
      const blocking = confirm === 'block'
      try {
        await (blocking ? blockWishAuthor(opened.id) : deleteWish(opened.id))
        // Bloquer retire aussi les autres vœux du même téléphone : on relit la boîte.
        setWishes((await getMyWishes()).wishes)
        closeSheet()
        setToast(blocking ? t('Personne bloquée') : t('Vœu supprimé'))
      } finally {
        setConfirm(null)
      }
    })

  const share = (name, message = shareText) =>
    attempt(async () => {
      if ((await shareImage(image.canvas, name, message)) === 'downloaded')
        setToast(t('Image enregistrée. Ajoute-la en statut avec ton lien 👆'))
    })

  const thank = () =>
    attempt(async () => {
      await thankWish(opened.id)
      patchWish(opened.id, { isThanked: true })
    })

  const report = () =>
    attempt(async () => {
      await reportWish(opened.id)
      patchWish(opened.id, { isReported: true })
      setToast(t("Merci, l'équipe TBF MOMENT va vérifier."))
    })

  function chooseFavorite() {
    store(FAVORITE_KEY, opened.id)
    setFavoriteId(opened.id)
  }

  const author = (w) => (w.authorName ? t('De {name}', { name: w.authorName }) : t('Vœu anonyme'))
  const recapTitle = noel ? t('Mon Noël en vœux ✨') : t('Mon année en vœux ✨')
  const sheetTitle = {
    link: isNew ? t('Ton lien est prêt ! 🎉') : t('Partage ton lien'),
    recap: recapTitle,
    print: t('Imprime tes vœux 🖨️'),
    greet: t('Mes vœux à mes proches ✍️'),
    greeting: t('Tes vœux sont en ligne ! 🎉'),
    person: t('Au nom d’un proche 💛'),
    wish: opened && author(opened),
  }[sheet?.type]

  const overlay = (
    <>
      {sheetTitle && (
        <Sheet label={sheetTitle} onClose={closeSheet}>
          {sheet.type === 'print' ? (
            <PrintOrder wishes={wishes} onClose={closeSheet} />
          ) : sheet.type === 'person' ? (
            <PersonalLink page={page} onCopy={copyLink} onClose={closeSheet} />
          ) : sheet.type === 'greet' ? (
            <GreetingForm
              page={page}
              onChange={setPage}
              onSaved={(saved) => {
                setPage(saved)
                setSheet({ type: 'greeting' })
              }}
              onClose={closeSheet}
            />
          ) : (
            <>
              <h2 className="lv-title">{sheetTitle}</h2>
              <div className="lv-preview" translate="no">
                {image && <img src={image.url} alt={opened?.message ?? t("Aperçu de l'image")} />}
              </div>
              {sheet.type === 'wish' && (
                <>
                  <button type="button" className="lv-big" disabled={!image || busy} onClick={() => share('mon-voeu-tbf')}>{t('📲 Publier en statut ou story')}</button>
                  <div className="lv-row two">
                    <button type="button" disabled={busy || opened.isThanked} onClick={thank}>{opened.isThanked ? t('🙏 Merci envoyé') : t('🙏 Dire merci')}</button>
                    <button type="button" aria-pressed={favoriteId === opened.id} onClick={chooseFavorite}>{favoriteId === opened.id ? t('❤️ Mon préféré') : t('🤍 Préféré')}</button>
                  </div>
                  <div className="lv-row">
                    <button type="button" disabled={busy || opened.isReported} onClick={report}>{opened.isReported ? t('🚩 Signalé') : t('🚩 Signaler')}</button>
                    <button type="button" className="danger" onClick={() => setConfirm('block')}>{t('⛔ Bloquer')}</button>
                    <button type="button" className="danger" onClick={() => setConfirm('delete')}>{t('🗑️ Supprimer')}</button>
                  </div>
                </>
              )}
              {sheet.type === 'greeting' && (
                <>
                  <button type="button" className="lv-big" disabled={!image || busy} onClick={() => share('mes-voeux-tbf', greetingText)}>{t('📲 Mettre en statut ou story')}</button>
                  <a className="lv-ghost" href={`https://wa.me/?text=${encodeURIComponent(greetingText)}`} target="_blank" rel="noopener noreferrer">{t('Envoyer à mes proches sur WhatsApp')}</a>
                  <button type="button" className="lv-ghost" onClick={() => setSheet({ type: 'person' })}>{t('Envoyer au nom d’un proche 💛')}</button>
                  <Link className="lv-link" to={`/v/${page.slug}`}>{t('Voir ma page')}</Link>
                </>
              )}
              {sheet.type === 'link' && (
                <>
                  <button type="button" className="lv-big" disabled={!image || busy} onClick={() => share('mon-lien-voeux-tbf')}>{t('📲 Mettre en statut ou story')}</button>
                  <a className="lv-ghost" href={`https://wa.me/?text=${encodeURIComponent(shareText)}`} target="_blank" rel="noopener noreferrer">{t('Envoyer le lien sur WhatsApp')}</a>
                  <p className="lv-note">{t("Astuce : sur Instagram, ajoute aussi l'autocollant « Lien » avec ton adresse.")}</p>
                </>
              )}
              {sheet.type === 'recap' && (
                <>
                  <button type="button" className="lv-big" disabled={!image || busy} onClick={() => share('mes-voeux-tbf')}>{t('📲 Publier mon récap')}</button>
                  <p className="lv-note">{t('Ton vœu préféré apparaît en bas. Change-le en ouvrant un vœu puis 🤍.')}</p>
                </>
              )}
              <button type="button" className="lv-ghost" onClick={closeSheet}>{t('Fermer')}</button>
            </>
          )}
        </Sheet>
      )}
      <ConfirmDialog
        open={confirm !== null && Boolean(opened)}
        busy={busy}
        title={confirm === 'block' ? t('Bloquer cette personne ?') : t('Supprimer ce vœu')}
        message={
          confirm === 'block'
            ? t("Elle ne pourra plus t'envoyer de vœux depuis ce téléphone, et ceux qu'elle t'a déjà envoyés seront supprimés. Elle ne le saura pas.")
            : t('Ce vœu sera supprimé définitivement.')
        }
        confirmLabel={confirm === 'block' ? t('Bloquer') : t('Supprimer')}
        onConfirm={confirmRemoval}
        onClose={() => setConfirm(null)}
      />
      {toast && <div className="lv-toast" role="status">{toast}</div>}
    </>
  )

  return (
    <FestivePage theme={page.theme} overlay={overlay}>
      <div className="lv-bar">
        <h1 className="lv-title">{t('Mes vœux')}</h1>
        {unread > 0 && <span className="lv-chip">{t('Nouveaux : {n}', { n: unread })}</span>}
        <button type="button" className="lv-chip" disabled={busy} title={t('Changer de fête')} onClick={() => updatePage({ theme: noel ? 'nouvel_an' : 'noel' })}>
          {noel ? `🎄 ${t('Noël')}` : `🥂 ${t('Nouvel An')}`} ⇄
        </button>
      </div>

      {page.isSuspended && (
        <div className="lv-err" role="alert">
          {t("Ton lien a été signalé : il est fermé le temps que l'équipe TBF MOMENT vérifie.")} <Link to="/support">{t('Nous écrire')}</Link>
        </div>
      )}
      {!page.isOpen && <div className="lv-err">{t('Ton lien est fermé : personne ne peut plus t’écrire. Tes vœux restent ici.')}</div>}

      <div className="lv-linkbox">
        <span translate="no">{shortWishUrl(page.slug)}</span>
        <button type="button" onClick={() => copyLink()}>{t('Copier')}</button>
      </div>
      <button type="button" className="lv-big" onClick={() => setSheet({ type: 'link' })}>{t('📲 Partager mon lien')}</button>
      <button type="button" className="lv-tile" onClick={() => setSheet({ type: 'greet' })}>
        <span className="env" aria-hidden="true">✍️</span>
        <span className="lv-grow">
          <b>{page.greeting ? t('Mes vœux à mes proches') : t('Écrire mes vœux à mes proches')}</b>
          {page.greeting ? <p translate="no">{page.greeting}</p> : <small>{t('Ton message et ta photo, en haut de ton lien')}</small>}
        </span>
        <span aria-hidden="true">›</span>
      </button>
      {page.greeting && (
        <button type="button" className="lv-tile" onClick={() => setSheet({ type: 'person' })}>
          <span className="env" aria-hidden="true">💛</span>
          <span className="lv-grow">
            <b>{t('Envoyer au nom d’un proche')}</b>
            <small>{t('Un lien avec son nom, par exemple « Pour Marie »')}</small>
          </span>
          <span aria-hidden="true">›</span>
        </button>
      )}

      {wishes.length === 0 ? (
        <div className="lv-ok">
          <div className="lv-emoji" aria-hidden="true">💌</div>
          <b>{t('Pas encore de vœux')}</b>
          <p className="lv-note">{t('Mets ton lien en statut : les vœux arrivent ici.')}</p>
        </div>
      ) : (
        <>
          <div className="lv-row two">
            <button type="button" onClick={() => setSheet({ type: 'recap' })}>{recapTitle}</button>
            <button type="button" onClick={() => setSheet({ type: 'print' })}>{t('🖨️ Imprimer mes vœux')}</button>
          </div>
          <ul className="lv-list">
            {wishes.map((w) => (
              <li key={w.id}>
                <button type="button" className={`lv-tile ${w.isRead ? '' : 'new'}`} onClick={() => openWish(w)}>
                  <span className="env" aria-hidden="true">{w.isRead ? (w.id === favoriteId ? '❤️' : '📭') : '💌'}</span>
                  <span className="lv-grow">
                    <b>{w.isRead ? author(w) : t('Nouveau vœu !')}</b>
                    {w.isRead ? <p translate="no">{w.message}</p> : <small>{t("Touche pour l'ouvrir")}</small>}
                  </span>
                  <small className="lv-when">{timeAgo(w.createdAt)}</small>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      <label className="lv-tile">
        <span className="env" aria-hidden="true">📧</span>
        <span className="lv-grow">
          <b>{t('Me prévenir par e-mail')}</b>
          <small>{t('Un e-mail quand de nouveaux vœux arrivent (au plus 1 par heure)')}</small>
        </span>
        <input
          type="checkbox"
          checked={page.emailAlerts}
          disabled={busy}
          onChange={(e) => updatePage({ emailAlerts: e.target.checked }, e.target.checked ? t('Tu recevras un e-mail quand des vœux arrivent 📧') : t('Alertes e-mail coupées'))}
        />
      </label>
      {page.isBusiness && (
        <BrandFields
          logo={page.logoUrl && mediaUrl(page.logoUrl)}
          color={page.color}
          disabled={busy}
          onColor={(color) => updatePage({ color }, t('Couleur enregistrée'))}
          onLogo={(logo) => attempt(async () => {
            setPage(await uploadWishLogo(logo))
            setToast(t('Logo enregistré'))
          })}
        />
      )}
      {sentCount > 0 && (
        <Link className="lv-tile" to="/mes-voeux/envoyes">
          <span className="env" aria-hidden="true">📬</span>
          <b className="lv-grow">{t('Mes vœux envoyés ({n})', { n: sentCount })}</b>
          <span aria-hidden="true">›</span>
        </Link>
      )}
      <p className="lv-note">{t('Les vœux contenant des insultes, des liens ou des numéros sont bloqués automatiquement.')}</p>
      <div className="lv-bar">
        <Link className="lv-link" to="/dashboard">{t('Tableau de bord')}</Link>
        <button type="button" className="lv-link" disabled={busy} onClick={() => updatePage({ isOpen: !page.isOpen })}>
          {page.isOpen ? t('Fermer mon lien') : t('Rouvrir mon lien')}
        </button>
      </div>
    </FestivePage>
  )
}
