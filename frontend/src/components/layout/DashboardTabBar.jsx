import { Calendar, Home, Menu, QrCode, Users } from 'lucide-react'
import { NavLink, useLocation } from 'react-router-dom'

const TABS = [
  { label: 'Accueil', to: '/dashboard', icon: Home, end: true },
  { label: 'Événements', to: '/dashboard/evenements', icon: Calendar },
  { label: 'Invités', to: '/dashboard/participants', icon: Users },
  { label: 'Check-in', to: '/dashboard/checkin', icon: QrCode },
]

const tabClass = (active) =>
  `flex min-w-0 flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${
    active ? 'text-brand-purple' : 'text-muted'
  }`

// Téléphone et tablette : les quatre pages les plus utiles à portée de pouce ; « Plus »
// ouvre le menu complet (caché à partir de lg, où la barre latérale est toujours là).
export default function DashboardTabBar({ menuOpen, onMenuClick }) {
  const { pathname } = useLocation()
  const inTabs = TABS.some((tab) => (tab.end ? pathname === tab.to : pathname.startsWith(tab.to)))

  return (
    <nav
      aria-label="Navigation principale"
      className="dashboard-tab-bar fixed inset-x-0 bottom-0 z-30 grid h-[calc(3.5rem+env(safe-area-inset-bottom))] grid-cols-5 border-t border-border-soft bg-bg pb-[env(safe-area-inset-bottom)] lg:hidden print:hidden"
    >
      {TABS.map((tab) => (
        <NavLink key={tab.to} to={tab.to} end={tab.end} className={({ isActive }) => tabClass(isActive)}>
          <tab.icon className="h-5 w-5" aria-hidden="true" />
          <span>{tab.label}</span>
        </NavLink>
      ))}
      <button
        type="button"
        onClick={onMenuClick}
        aria-haspopup="true"
        aria-expanded={menuOpen}
        className={tabClass(!inTabs)}
      >
        <Menu className="h-5 w-5" aria-hidden="true" />
        <span>Plus</span>
      </button>
    </nav>
  )
}
