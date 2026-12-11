import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getWishStatuses } from '../api/wishes'
import FestivePage from '../components/wishes/FestivePage'
import { t } from '../i18n'
import { useSeo } from '../utils/seo'
import { readSentWishes } from '../utils/wishes'
import { wishSeason } from '../utils/wishSeason'

// /mes-voeux/envoyes : sans compte, d'après les jetons gardés sur ce téléphone.
export default function SentWishes() {
  const [wishes] = useState(readSentWishes)
  const [statuses, setStatuses] = useState({})
  const [error, setError] = useState('')
  useSeo({ title: t('Mes vœux envoyés'), path: '/mes-voeux/envoyes', noindex: true })

  useEffect(() => {
    if (!wishes.length) return
    getWishStatuses(wishes.map((w) => w.token))
      .then((list) => setStatuses(Object.fromEntries(list.map((s) => [s.token, s]))))
      .catch((err) => setError(t(err.message)))
  }, [wishes])

  const describe = ({ token, name }) => {
    if (statuses[token]?.isThanked) return ['🙏', t('{name} te dit merci !', { name })]
    if (statuses[token]?.isRead) return ['👀', t('{name} a lu ton vœu', { name })]
    return ['💌', t('Vœu envoyé à {name}', { name })]
  }

  return (
    <FestivePage theme={wishSeason()?.id === 'nouvel-an' ? 'nouvel_an' : 'noel'}>
      <h1 className="lv-title">{t('Mes vœux envoyés')}</h1>
      {error && <div className="lv-err" role="alert">{error}</div>}
      {wishes.length === 0 ? (
        <p className="lv-note">{t("Tu n'as pas encore envoyé de vœu depuis ce téléphone.")}</p>
      ) : (
        <ul className="lv-list">
          {wishes.map((wish) => {
            const [emoji, title] = describe(wish)
            return (
              <li key={wish.token} className="lv-tile">
                <span className="env" aria-hidden="true">{emoji}</span>
                <span className="lv-grow">
                  <b>{title}</b>
                  <p translate="no">« {wish.message} »</p>
                  <small>
                    {t('À @{slug}', { slug: wish.slug })} · {wish.signed ? t('signé') : t('anonyme 🤫')}
                  </small>
                </span>
              </li>
            )
          })}
        </ul>
      )}
      {wishes.some((w) => !w.signed) && (
        <p className="lv-note">{t("Les vœux anonymes restent anonymes : ils ne savent pas que c'est toi.")}</p>
      )}
      <Link className="lv-big" to="/voeux">{t('👉 Crée ton propre lien de vœux')}</Link>
      <p className="lv-note">{t('Ce suivi est gardé sur ce téléphone uniquement.')}</p>
    </FestivePage>
  )
}
