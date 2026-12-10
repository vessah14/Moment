import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { t } from '../../i18n'
import { wishSeason } from '../../utils/wishSeason'
import { useCookieConsent } from '../layout/CookieConsent'
import Button from '../ui/Button'
import Dialog from '../ui/Dialog'

// Petit téléphone (iPhone 7/8…) : en haut de page, la pastille cacherait les boutons de
// l'accueil ; elle attend que le visiteur ait dépassé ces boutons.
const hasRoom = () => window.innerWidth >= 640 || window.innerHeight >= 720 || window.scrollY > 400

// Pastille des vœux, en bas à droite de l’accueil pendant les fêtes. Le bouton
// « Remonter en haut » passe au-dessus d'elle (index.css). Affichée après la réponse au
// bandeau cookies (même coin de l'écran).
export default function WishesPill() {
  const [open, setOpen] = useState(false)
  const [visible, setVisible] = useState(hasRoom)
  const [hopped, setHopped] = useState(false)
  const consent = useCookieConsent()

  useEffect(() => {
    const update = () => setVisible(hasRoom())
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [])

  const season = wishSeason()
  if (!season || !consent) return null

  const newYear = season.id === 'nouvel-an'
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        onAnimationEnd={() => setHopped(true)}
        className={`wishes-pill ${hopped ? '' : 'wishes-pill-hop'} ${visible ? 'inline-flex' : 'hidden'} fixed right-5 bottom-5 z-40 min-h-13 items-center gap-3 rounded-full bg-[linear-gradient(92deg,var(--color-brand-orange),var(--color-brand-pink)_50%,var(--color-brand-purple))] px-5 text-[15px] font-semibold whitespace-nowrap text-white shadow-[0_8px_28px_rgb(108_75_244/0.45)] transition-[filter] hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-purple`}
      >
        <span aria-hidden="true" className="text-2xl leading-none">{newYear ? season.emoji : '🎁'}</span>
        {t('Envoie tes vœux')}
        <span aria-hidden="true" className="absolute -top-0.5 right-2 h-3.5 w-3.5 rounded-full border-2 border-bg bg-[#ffc83d]" />
      </button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        size="max-w-md"
        title={`${season.emoji} ${newYear ? t('Bonne année {year}', { year: season.year }) : t('Reçois tes vœux de Noël')}`}
      >
        <p className="text-sm leading-relaxed text-muted">
          {t("Crée ton lien et mets-le en statut WhatsApp. Tes proches t'écrivent, signés ou anonymes, sans compte.")}
        </p>
        <Button as={Link} to="/dashboard/voeux" className="mt-5 w-full">
          {t('Créer mon lien de vœux')}
        </Button>
        <p className="mt-3 text-center text-xs text-faint">{t('100 % gratuit. Un compte te suffit pour lire tes vœux.')}</p>
      </Dialog>
    </>
  )
}
