import { useState } from 'react'
import { Link } from 'react-router-dom'
import BrandLogo from '../ui/BrandLogo'
import DashboardSidebar from './DashboardSidebar'
import EmailVerificationBanner from './EmailVerificationBanner'
import DashboardTabBar from './DashboardTabBar'
import DashboardTopbar from './DashboardTopbar'
import { markFirstEventPrompted } from '../../utils/firstEvent'
import { useSeo } from '../../utils/seo'
import DashboardNotificationsProvider from './DashboardNotifications'

// focus : premier événement, sans le menu du tableau de bord (trop d'entrées pour un
// nouveau client) ; seulement le logo et une sortie « Plus tard ».
export default function DashboardLayout({ children, focus = false }) {
  useSeo({ title: 'Tableau de bord', noindex: true })
  const [sidebarOpen, setSidebarOpen] = useState(false)

  if (focus) {
    return (
      <div className="touch-ui min-h-svh">
        <header className="flex items-center justify-between gap-4 border-b border-border-soft/60 px-4 py-3 sm:px-8">
          <Link to="/" title="Retour à l'accueil">
            <BrandLogo className="h-8 w-auto" />
          </Link>
          <Link to="/dashboard" onClick={markFirstEventPrompted} className="text-sm font-medium text-muted hover:text-ink">
            Plus tard
          </Link>
        </header>
        <div className="mx-auto max-w-5xl px-4 py-6 sm:px-8 sm:py-8">
          <EmailVerificationBanner />
          {children}
        </div>
      </div>
    )
  }

  return (
    <DashboardNotificationsProvider>
      <div className="touch-ui flex">
        <DashboardSidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
        <div className="min-h-svh min-w-0 flex-1">
          <DashboardTopbar />
          {/* Bas de page dégagé : le bouton « Remonter » et la barre d'onglets ne couvrent pas la dernière ligne. */}
          <div className="px-4 pt-6 pb-36 lg:pb-20 sm:px-8 sm:pt-8">
            <EmailVerificationBanner />
            {children}
          </div>
        </div>
        <DashboardTabBar menuOpen={sidebarOpen} onMenuClick={() => setSidebarOpen(true)} />
      </div>
    </DashboardNotificationsProvider>
  )
}
