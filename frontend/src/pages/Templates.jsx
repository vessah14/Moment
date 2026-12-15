import { Plus, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import TemplateCard from '../components/templates/TemplateCard'
import Header from '../components/layout/Header'
import Footer from '../components/layout/Footer'
import { TEMPLATES } from '../data/templates'
import { TEMPLATE_UNIVERSES } from '../data/templateUniverses'
import { routeSeo } from '../data/seoRoutes'
import { siteUrl, useSeo } from '../utils/seo'
import { t } from '../i18n'

const PREMIUM_TEMPLATES = TEMPLATES.filter(tpl => tpl.theme)

// Univers partagés avec l'accueil (data/templateUniverses.js).
const TEMPLATE_CATEGORIES = TEMPLATE_UNIVERSES

const PAGE_SIZE = 12

export default function Templates () {
  useSeo(routeSeo('/modeles', siteUrl()))
  const [searchParams] = useSearchParams()
  const initialCategory = searchParams.get('categorie')
  const initialGroup = TEMPLATE_CATEGORIES.find(group =>
    group.id === initialCategory || group.categories.includes(initialCategory)
  )
  const [category, setCategory] = useState(initialGroup?.id ?? 'Tous')
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(PAGE_SIZE)

  const changeCategory = id => {
    setCategory(id)
    setLimit(PAGE_SIZE)
  }
  const changeQuery = text => {
    setQuery(text)
    setLimit(PAGE_SIZE)
  }

  const filtered = useMemo(() => {
    return TEMPLATES.filter(tpl => {
      const selectedGroup = TEMPLATE_CATEGORIES.find(group => group.id === category)
      const matchesCategory = !selectedGroup || selectedGroup.categories.includes(tpl.category)
      const searchableText = `${tpl.name} ${tpl.subtitle ?? ''} ${tpl.category} ${t(tpl.subtitle ?? '')} ${t(tpl.category)}`.toLowerCase()
      const matchesQuery = searchableText.includes(query.trim().toLowerCase())
      return matchesCategory && matchesQuery
    })
  }, [category, query])

  // Les premium d'abord, puis les autres : on en montre quelques-uns, la suite à la demande.
  const premium = filtered.filter(tpl => tpl.theme).slice(0, limit)
  const others = filtered.filter(tpl => !tpl.theme).slice(0, limit - premium.length)
  const remaining = filtered.length - premium.length - others.length

  return (
    <div className='flex min-h-svh flex-col'>
      <Header />

      <main className='touch-ui mx-auto w-full max-w-7xl flex-1 px-6 py-12'>
        <div className='flex flex-wrap items-start justify-between gap-6'>
          <div>
            <h1 className='text-3xl font-bold text-ink'>
              {t('{n} modèles prêts à publier', { n: TEMPLATES.length })}
            </h1>
            <p className='mt-2 text-muted'>
              {t("Dupliquez un modèle, il devient le vôtre dans le Builder.")}
            </p>
          </div>

          <div className='relative'>
            <Search className='pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-faint' />
            <input
              type='search'
              value={query}
              onChange={e => changeQuery(e.target.value)}
              aria-label={t("Rechercher un modèle par nom ou catégorie")}
              placeholder={t("Rechercher un modèle")}
              className='w-64 rounded-lg border border-border bg-surface py-2.5 pr-4 pl-10 text-sm text-ink placeholder:text-faint outline-none focus:border-brand-purple'
            />
          </div>
        </div>

        <div className='mt-8 flex flex-wrap gap-3'>
          <button
            type='button'
            aria-pressed={category === 'Tous'}
            onClick={() => changeCategory('Tous')}
            className={`rounded-full px-4 py-2 text-sm font-medium transition ${
              category === 'Tous'
                ? 'bg-[linear-gradient(92deg,_var(--color-brand-indigo),_var(--color-brand-purple))] text-white'
                : 'border border-border text-muted hover:border-faint hover:text-ink'
            }`}
          >
            {t('Tous')} · {TEMPLATES.length}
          </button>
          {TEMPLATE_CATEGORIES.map(group => {
            const isActive = group.id === category
            const count = TEMPLATES.filter(tpl => group.categories.includes(tpl.category)).length
            return (
              <button
                key={group.id}
                type='button'
                aria-pressed={isActive}
                onClick={() => changeCategory(isActive ? 'Tous' : group.id)}
                className={`rounded-full px-4 py-2 text-sm font-medium transition ${
                  isActive
                    ? 'bg-[linear-gradient(92deg,_var(--color-brand-indigo),_var(--color-brand-purple))] text-white'
                    : 'border border-border text-muted hover:border-faint hover:text-ink'
                }`}
              >
                {t(group.label)} · {count}
              </button>
            )
          })}
        </div>

        {premium.length > 0 && (
          <section className='mt-10'>
            <h2 className='text-xs font-semibold tracking-widest text-[color:var(--color-gold-text)] uppercase'>
              {t('Modèles premium ({n}) · ouverture animée, fond animé, musique', { n: PREMIUM_TEMPLATES.length })}
            </h2>
            <div className='mt-5 grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'>
              {premium.map(tpl => (
                <TemplateCard key={tpl.name} template={tpl} />
              ))}
            </div>
          </section>
        )}

        {filtered.length === 0 ? (
          <div className='mt-10 rounded-2xl border border-border-soft bg-surface px-6 py-10 text-center' role='status'>
            <h2 className='text-lg font-semibold text-ink'>{t("Aucun modèle ne correspond à votre recherche")}</h2>
            <p className='mt-2 text-sm text-muted'>{t("Essayez un autre nom ou une autre catégorie, ou effacez votre recherche.")}</p>
            <button
              type='button'
              onClick={() => {
                changeQuery('')
                changeCategory('Tous')
              }}
              className='mt-5 min-h-11 rounded-full bg-brand-purple px-5 text-sm font-semibold text-white transition hover:bg-brand-indigo'
            >
              {t("Afficher tous les modèles")}
            </button>
          </div>
        ) : others.length > 0 && (
          <div className='mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'>
            {others.map(tpl => (
              <TemplateCard key={tpl.name} template={tpl} />
            ))}

            {category === 'Tous' && !query.trim() && remaining === 0 && (
              <Link
                to='/builder'
                className='flex min-h-[28rem] flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border bg-surface/40 text-center transition hover:border-faint'
              >
                <span className='flex h-10 w-10 items-center justify-center rounded-xl bg-surface-2'>
                  <Plus className='h-5 w-5 text-muted' />
                </span>
                <span className='font-semibold text-ink'>{t("Page vierge")}</span>
                <span className='max-w-[10rem] text-xs text-faint'>
                  {t("Composer librement dans le Builder")}
                </span>
              </Link>
            )}
          </div>
        )}

        {remaining > 0 && (
          <p className='mt-8 text-center'>
            <button
              type='button'
              onClick={() => setLimit(limit + PAGE_SIZE)}
              className='min-h-11 rounded-full border border-border px-6 text-sm font-semibold text-ink transition hover:border-brand-purple'
            >
              {t('Voir plus de modèles ({n})', { n: remaining })}
            </button>
          </p>
        )}
      </main>

      <Footer />
    </div>
  )
}
