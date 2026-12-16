import { Bell, LogOut, Plus, Search, Settings } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Link, useNavigate } from 'react-router-dom'
import { logout } from '../../api/auth'
import { CURRENT_USER_UPDATED_EVENT, getCurrentUser, mediaUrl } from '../../api/client'
import { PhotoOr } from '../ui/Avatar'
import { listEvents } from '../../api/events'
import { listGuests } from '../../api/guests'
import { buildDashboardSearchIndex } from '../../data/dashboardSearchIndex'
import { useDashboardNotifications } from './DashboardNotificationsContext'
import Button from '../ui/Button'
import ThemeToggle from '../ui/ThemeToggle'
import LanguageSwitcher from '../ui/LanguageSwitcher'
import GlobalSearch from './GlobalSearch'
import { useToast } from '../../utils/useToast'

function initials(fullName) {
  if (!fullName) return '?'
  return fullName
    .split(' ')
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
}

export default function DashboardTopbar() {
  const navigate = useNavigate()
  const toast = useToast()
  const {
    items: notifications,
    unreadCount,
    error: notificationError,
    markRead,
    browserPermission,
    requestBrowserPermission,
  } = useDashboardNotifications()
  const [notifOpen, setNotifOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const searchRef = useRef(null)
  const [searchData, setSearchData] = useState({ events: [], guests: [] })
  const [user, setUser] = useState(getCurrentUser)

  useEffect(() => {
    const updateUser = () => setUser(getCurrentUser())
    window.addEventListener(CURRENT_USER_UPDATED_EVENT, updateUser)
    return () => window.removeEventListener(CURRENT_USER_UPDATED_EVENT, updateUser)
  }, [])

  // Événements et invités de la recherche : chargés à la première utilisation du champ,
  // pas à chaque page du tableau de bord (tous les invités de tous les événements).
  const searchLoaded = useRef(false)
  const loadSearchData = () => {
    if (searchLoaded.current) return
    searchLoaded.current = true
    Promise.all([listEvents(), listGuests()])
      .then(([events, guests]) => setSearchData({ events: events ?? [], guests: guests ?? [] }))
      .catch(() => {
        searchLoaded.current = false
      })
  }

  // Téléphone : flushSync garde le focus dans le geste, sinon iOS n'ouvre pas le clavier.
  const toggleSearch = () => {
    flushSync(() => setSearchOpen((v) => !v))
    if (!searchOpen) searchRef.current?.querySelector('input')?.focus()
  }

  const handleLogout = () => {
    logout()
    setProfileOpen(false)
    navigate('/connexion')
  }

  const openNotification = async (notification) => {
    setNotifOpen(false)
    try {
      await markRead(notification.id)
      navigate(notification.link)
    } catch (error) {
      toast(error.message || 'Impossible de marquer cette notification comme lue.', { variant: 'danger' })
    }
  }

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2 border-b border-border-soft/60 px-3 py-3 sm:flex-nowrap sm:gap-4 sm:px-8 sm:py-5">
      <button
        type="button"
        onClick={toggleSearch}
        aria-label="Rechercher"
        aria-expanded={searchOpen}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-surface-2 hover:text-ink sm:hidden"
      >
        <Search className="h-5 w-5" />
      </button>

      <div
        ref={searchRef}
        className={`${searchOpen ? '' : 'hidden'} order-last w-full sm:order-none sm:block sm:min-w-0 sm:flex-1`}
      >
        <GlobalSearch
          placeholder="Rechercher"
          buildIndex={() => buildDashboardSearchIndex(searchData.events, searchData.guests)}
          onActivate={loadSearchData}
        />
      </div>

      <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-5">
        <LanguageSwitcher className="shrink-0" />
        <ThemeToggle className="hidden md:inline-flex" showLabels={false} />

        <div className="relative" onKeyDown={(e) => e.key === 'Escape' && setNotifOpen(false)}>
          <button
            type="button"
            onClick={() => setNotifOpen((v) => !v)}
            aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} non lues` : 'Notifications'}
            aria-expanded={notifOpen}
            className="relative flex h-11 w-11 shrink-0 items-center justify-center text-muted hover:text-ink"
          >
            <Bell className="h-5 w-5" />
            {unreadCount > 0 && (
              <span className="absolute top-0 right-0 min-w-4 rounded-full bg-danger px-1 text-center text-[10px] font-bold leading-4 text-white">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <>
              <button
                type="button"
                aria-label="Fermer les notifications"
                onClick={() => setNotifOpen(false)}
                className="fixed inset-0 z-40 cursor-default"
              />
              <div className="pop-in absolute top-full right-0 origin-top-right z-50 mt-3 w-[min(18rem,calc(100vw-2rem))] rounded-xl border border-border-soft bg-panel p-3 shadow-xl">
                <div className="flex items-center justify-between px-2 pb-2">
                  <p className="text-xs font-semibold tracking-wider text-faint uppercase">Notifications</p>
                  {unreadCount > 0 && <span className="text-[11px] text-brand-purple">{unreadCount} {unreadCount > 1 ? 'non lues' : 'non lue'}</span>}
                </div>
                {browserPermission === 'default' && (
                  <button
                    type="button"
                    onClick={requestBrowserPermission}
                    className="mb-2 w-full rounded-lg border border-brand-purple/30 bg-brand-purple/10 px-2.5 py-2 text-left text-xs font-medium text-brand-purple transition hover:bg-brand-purple/15"
                  >
                    Activer les notifications sur cet appareil
                  </button>
                )}
                {notificationError && (
                  <p className="px-2 py-2 text-xs text-danger">{notificationError}</p>
                )}
                {!notificationError && notifications.length === 0 && (
                  <p className="px-2 py-4 text-center text-xs text-faint">Aucune notification pour le moment.</p>
                )}
                <div className="max-h-80 overflow-y-auto">
                  {notifications.slice(0, 5).map((notification) => (
                    <button
                      key={notification.id}
                      type="button"
                      onClick={() => openNotification(notification)}
                      className={`w-full rounded-lg px-2 py-2 text-left hover:bg-surface-2 ${
                        notification.readAt ? '' : 'bg-brand-purple/5'
                      }`}
                    >
                      <span className="block text-xs font-semibold text-ink">{notification.title}</span>
                      <span className="mt-0.5 block text-xs text-muted">{notification.message}</span>
                      <span className="mt-1 block text-[10px] text-faint">{notification.eventName}</span>
                    </button>
                  ))}
                </div>
                <Link
                  to="/dashboard/notifications"
                  onClick={() => setNotifOpen(false)}
                  className="mt-2 block rounded-lg px-2 py-2 text-center text-xs font-semibold text-brand-purple hover:bg-brand-purple/10"
                >
                  Voir toutes les notifications
                </Link>
              </div>
            </>
          )}
        </div>

        <Button
          as={Link}
          to="/dashboard/evenements/nouveau"
          variant="outline"
          className="h-11 w-11 shrink-0 px-0 py-0 sm:h-auto sm:w-auto sm:px-6 sm:py-3 sm:text-sm"
          title="Créer un événement"
        >
          <Plus className="h-4 w-4 sm:hidden" aria-hidden="true" />
          <span className="sr-only sm:not-sr-only">Nouvel événement</span>
        </Button>

        <div className="relative" onKeyDown={(e) => e.key === 'Escape' && setProfileOpen(false)}>
          <button
            type="button"
            onClick={() => setProfileOpen((v) => !v)}
            aria-label={`Menu du compte${user?.fullName ? ` de ${user.fullName}` : ''}`}
            aria-expanded={profileOpen}
            className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand-purple/20 text-sm font-semibold text-brand-purple"
          >
              <PhotoOr src={mediaUrl(user?.photoUrl)}>{initials(user?.fullName)}</PhotoOr>
          </button>

          {profileOpen && (
            <>
              <button
                type="button"
                aria-label="Fermer le menu profil"
                onClick={() => setProfileOpen(false)}
                className="fixed inset-0 z-40 cursor-default"
              />
              <div className="pop-in absolute top-full right-0 origin-top-right z-50 mt-3 w-56 rounded-xl border border-border-soft bg-panel p-1.5 shadow-xl">
                <div className="px-3 py-2">
                  <p className="truncate text-sm font-medium text-ink">
                    {user?.fullName ?? 'Utilisateur'}
                  </p>
                  <p className="truncate text-xs text-faint">{user?.email}</p>
                </div>
                <Link
                  to="/dashboard/parametres"
                  onClick={() => setProfileOpen(false)}
                  className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-muted hover:bg-surface-2 hover:text-ink"
                >
                  <Settings className="h-4 w-4" />
                  Paramètres
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-danger hover:bg-danger/10"
                >
                  <LogOut className="h-4 w-4" />
                  Se déconnecter
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
