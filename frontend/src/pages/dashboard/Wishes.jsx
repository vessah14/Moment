import { AlertTriangle, Copy, MessageCircle, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { createWishPage, deleteWish, getMyWishes, setWishPageOpen } from '../../api/wishes'
import DashboardLayout from '../../components/layout/DashboardLayout'
import Button from '../../components/ui/Button'
import { ConfirmDialog } from '../../components/ui/Dialog'
import { SkeletonList } from '../../components/ui/Skeleton'
import { locale, t } from '../../i18n'
import { siteUrl } from '../../utils/seo'
import { useToast } from '../../utils/useToast'
import { wishSeason } from '../../utils/wishSeason'

export default function Wishes() {
  const toast = useToast()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [toDelete, setToDelete] = useState(null)

  useEffect(() => {
    getMyWishes()
      .then(setData)
      .catch((err) => setError(err.message))
  }, [])

  const run = async (action) => {
    setError('')
    setBusy(true)
    try {
      await action()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const savePage = (request) =>
    run(async () => {
      const page = await request()
      setData((prev) => ({ ...prev, page }))
    })

  const create = (e) => {
    e.preventDefault()
    const name = new FormData(e.currentTarget).get('displayName').trim()
    savePage(() => createWishPage(name))
  }

  const remove = () =>
    run(async () => {
      try {
        await deleteWish(toDelete)
        setData((prev) => ({ ...prev, wishes: prev.wishes.filter((w) => w.id !== toDelete) }))
      } finally {
        setToDelete(null)
      }
    })

  const page = data?.page
  const wishes = data?.wishes ?? []
  const url = page ? `${siteUrl()}/voeux/${page.slug}` : ''
  const shareText = `${wishSeason()?.emoji ?? '💌'} ${t('Envoie-moi tes vœux, signés ou anonymes :')} ${url}`

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      toast(t('Lien copié'))
    } catch {
      toast(t('Copie impossible : sélectionne le lien pour le copier.'), { variant: 'error' })
    }
  }

  return (
    <DashboardLayout>
      <h1 className="text-2xl font-bold text-ink">{t('Mes vœux')}</h1>
      <p className="mt-1.5 text-sm text-muted">{t('Partage ton lien : tes proches t’écrivent sans compte, et toi seul·e lis leurs vœux.')}</p>

      {error && (
        <p role="alert" className="mt-6 rounded-lg border border-danger/30 bg-danger/10 px-4 py-2.5 text-sm text-danger">
          {error}
        </p>
      )}
      {!data && !error && <SkeletonList rows={4} />}

      {data && !page && (
        <form onSubmit={create} className="mt-6 max-w-md rounded-2xl border border-border-soft bg-surface p-5">
          <label className="block text-sm font-medium text-ink">
            {t('Ton prénom, affiché sur ta page de vœux')}
            <input
              name="displayName"
              required
              maxLength={40}
              autoComplete="given-name"
              className="mt-1.5 w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-base text-ink outline-none focus:border-brand-purple"
            />
          </label>
          <Button type="submit" disabled={busy} className="mt-4 w-full disabled:opacity-50">
            {t('Créer mon lien de vœux')}
          </Button>
        </form>
      )}

      {page && (
        <>
          <section className="mt-6 max-w-2xl rounded-2xl border border-border-soft bg-surface p-5">
            <p translate="no" className="font-medium break-all text-ink select-all">{url}</p>
            <div className="mt-4 flex flex-wrap gap-3">
              {page.isOpen && (
                <Button as="a" href={`https://wa.me/?text=${encodeURIComponent(shareText)}`} target="_blank" rel="noopener noreferrer">
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  {t('Partager sur WhatsApp')}
                </Button>
              )}
              <Button variant="outline" onClick={copy}>
                <Copy className="h-4 w-4" aria-hidden="true" />
                {t('Copier le lien')}
              </Button>
              <Button variant="ghost" disabled={busy} onClick={() => savePage(() => setWishPageOpen(!page.isOpen))}>
                {page.isOpen ? t('Fermer mon lien') : t('Rouvrir mon lien')}
              </Button>
            </div>
            {!page.isOpen && <p className="mt-3 text-sm text-muted">{t('Ton lien est fermé : personne ne peut plus t’écrire. Tes vœux restent ici.')}</p>}
          </section>

          <h2 className="mt-8 text-lg font-bold text-ink">{t('Vœux reçus : {n}', { n: wishes.length })}</h2>
          <div className="mt-4 max-w-2xl space-y-3">
            {wishes.length === 0 && (
              <p className="rounded-xl border border-dashed border-border-soft py-10 text-center text-sm text-faint">
                {t('Aucun vœu pour le moment. Partage ton lien pour recevoir le premier.')}
              </p>
            )}
            {wishes.map((wish) => (
              <article key={wish.id} className="rounded-xl border border-border-soft bg-surface p-5">
                {wish.alert && (
                  <p className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-brand-orange/15 px-3 py-1 text-xs font-semibold text-brand-orange">
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                    {wish.alert}
                  </p>
                )}
                <p translate="no" className="break-words whitespace-pre-line text-ink">{wish.message}</p>
                <div className="mt-3 flex items-center justify-between gap-3 text-xs text-faint">
                  <span>
                    {wish.authorName ? <strong translate="no" className="font-semibold text-muted">{wish.authorName}</strong> : t('Anonyme')}
                    {' · '}
                    {new Date(wish.createdAt).toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' })}
                  </span>
                  <button
                    type="button"
                    onClick={() => setToDelete(wish.id)}
                    aria-label={t('Supprimer ce vœu')}
                    className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-danger"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </>
      )}

      <ConfirmDialog
        open={Boolean(toDelete)}
        title={t('Supprimer ce vœu')}
        message={t('Ce vœu sera supprimé définitivement.')}
        busy={busy}
        onConfirm={remove}
        onClose={() => setToDelete(null)}
      />
    </DashboardLayout>
  )
}
