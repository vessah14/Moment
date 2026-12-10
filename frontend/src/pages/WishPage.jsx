import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getPublicWishPage, sendWish } from '../api/wishes'
import BrandLogo from '../components/ui/BrandLogo'
import Button from '../components/ui/Button'
import { SkeletonList } from '../components/ui/Skeleton'
import { t } from '../i18n'
import { useSeo } from '../utils/seo'
import { wishSeason } from '../utils/wishSeason'

const FIELD =
  'mt-1.5 w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-base text-ink placeholder:text-faint outline-none focus:border-brand-purple'

// Page ouverte par les proches (/voeux/{slug}) : un mot signé ou anonyme, sans compte.
export default function WishPage() {
  const { slug } = useParams()
  const [page, setPage] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  useSeo({
    title: page ? t('Envoie tes vœux à {name}', { name: page.displayName }) : t('Lien de vœux'),
    path: `/voeux/${slug}`,
    noindex: true,
  })

  useEffect(() => {
    let cancelled = false
    setPage(null)
    setLoadError('')
    getPublicWishPage(slug)
      .then((data) => !cancelled && setPage(data))
      .catch((err) => {
        if (!cancelled) setLoadError(err.status === 404 ? t("Ce lien de vœux n'existe pas ou n'est plus ouvert.") : err.message)
      })
    return () => {
      cancelled = true
    }
  }, [slug])

  const submit = async (e) => {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    setError('')
    setSending(true)
    try {
      await sendWish(slug, { authorName: form.get('authorName').trim() || null, message: form.get('message').trim() })
      setSent(true)
    } catch (err) {
      setError(err.status === 404 ? t("Ce lien de vœux n'existe pas ou n'est plus ouvert.") : err.message)
    } finally {
      setSending(false)
    }
  }

  return (
    <main className="mx-auto flex min-h-svh max-w-md flex-col px-5 py-5">
      <Link to="/" className="self-center">
        <BrandLogo className="h-8 w-auto" />
      </Link>
      <div className="my-auto py-5">
        {loadError && <p role="alert" className="text-center text-muted">{loadError}</p>}
        {!loadError && !page && <SkeletonList rows={3} />}
        {page && (
          <>
            <p aria-hidden="true" className="text-center text-4xl">{wishSeason()?.emoji ?? '💌'}</p>
            <h1 translate="no" className="mt-2 text-center text-2xl sm:text-3xl font-bold break-words text-ink">
              {t('Envoie tes vœux à {name}', { name: page.displayName })}
            </h1>
            {sent ? (
              <div role="status" className="mt-8 text-center">
                <p className="text-lg font-semibold text-ink">{t('Ton vœu est parti !')}</p>
                <Button variant="outline" className="mt-5" onClick={() => setSent(false)}>
                  {t('Écrire un autre vœu')}
                </Button>
              </div>
            ) : (
              <form onSubmit={submit} className="mt-5 space-y-4">
                <label className="block text-sm font-medium text-ink">
                  {t('Ton vœu')}
                  <textarea name="message" required rows={4} maxLength={1000} className={`${FIELD} resize-none`} />
                </label>
                <label className="block text-sm font-medium text-ink">
                  {t('Ton prénom (laisse vide pour rester anonyme)')}
                  <input name="authorName" maxLength={60} autoComplete="given-name" className={FIELD} />
                </label>
                {error && <p role="alert" className="text-sm text-danger">{error}</p>}
                <Button type="submit" disabled={sending} className="w-full disabled:opacity-50">
                  {sending ? t('Envoi…') : t('Envoyer mon vœu')}
                </Button>
              </form>
            )}
          </>
        )}
      </div>
    </main>
  )
}
