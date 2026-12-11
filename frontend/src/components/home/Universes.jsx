import { Briefcase, Gift, GraduationCap, Heart } from 'lucide-react'
import { Link } from 'react-router-dom'
import { TEMPLATES } from '../../data/templates'
import { TEMPLATE_UNIVERSES } from '../../data/templateUniverses'
import SectionHeader from './SectionHeader'
import { t } from '../../i18n'

// « Pour qui ? » (repris du prototype) : les quatre univers, chacun ouvre la galerie
// filtrée sur ses modèles.
const ICONS = { prive: Heart, ecoles: GraduationCap, entreprises: Briefcase, saisons: Gift }

const countFor = (universe) =>
  TEMPLATES.filter((t) => t.theme && universe.categories.includes(t.category)).length

export default function Universes() {
  return (
    <section className="relative" aria-labelledby="universes-heading">
      <div className="mx-auto max-w-7xl px-6 py-12 sm:py-20">
        <SectionHeader id="universes-heading" eyebrow={t("Pour qui ?")} title={t("Familles, écoles, entreprises : chacun son univers")}>
          {t("Choisissez votre univers, puis votre type d'événement. TBF Moment propose le modèle, les sections et les textes adaptés.")}
        </SectionHeader>

        <div className="mt-8 grid gap-3 sm:mt-10 sm:gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {TEMPLATE_UNIVERSES.map((u) => {
            const Icon = ICONS[u.id]
            const count = countFor(u)
            return (
              <Link
                key={u.id}
                to={`/modeles?categorie=${u.id}`}
                className="group relative grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 overflow-hidden rounded-[20px] border border-border-soft bg-surface p-4 sm:flex sm:flex-col sm:gap-2 sm:p-5 transition hover:border-[color:var(--u)]"
                style={{ '--u': u.color }}
              >
                <span
                  className="row-span-3 grid h-11 w-11 place-items-center rounded-[14px]"
                  style={{ background: `${u.color}38`, color: u.color }}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="text-lg sm:mt-2 font-bold text-ink">{t(u.label)}</h3>
                <p className="text-sm leading-relaxed text-muted">{t(u.description)}</p>
                <span className="mt-auto text-sm sm:pt-3 font-semibold text-ink">
                  {t(count > 1 ? '{n} modèles →' : '{n} modèle →', { n: count })}
                </span>
              </Link>
            )
          })}
        </div>
      </div>
    </section>
  )
}
