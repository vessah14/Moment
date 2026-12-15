import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  deleteNotification,
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../../api/notifications'
import {
  ensureNotificationServiceWorker,
  getBrowserNotificationPermission,
  requestBrowserNotificationPermission,
  showBrowserNotification,
} from '../../utils/browserNotifications'
import { useToast } from '../../utils/useToast'
import { DashboardNotificationsContext } from './DashboardNotificationsContext'
const REFRESH_INTERVAL_MS = 10000

export default function DashboardNotificationsProvider({ children }) {
  const toast = useToast()
  const navigate = useNavigate()
  const [feed, setFeed] = useState({ items: [], unreadCount: 0 })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [browserPermission, setBrowserPermission] = useState(getBrowserNotificationPermission)
  const initialized = useRef(false)
  const seenIds = useRef(new Set())

  const applyFeed = useCallback((nextFeed) => {
    const items = nextFeed?.items ?? []
    if (initialized.current) {
      const fresh = items.filter((item) => !seenIds.current.has(item.id))
      for (const item of fresh.slice(0, 3)) {
        toast(`${item.title} — ${item.message}`, { variant: 'info', duration: 2000 })
        showBrowserNotification({
          title: item.title,
          body: item.eventName ? `${item.eventName} · ${item.message}` : item.message,
          link: item.link,
          tag: item.id,
          onNavigate: navigate,
        })
      }
      if (fresh.length > 3) {
        toast(`${fresh.length - 3} autres nouvelles notifications`, { variant: 'info', duration: 2000 })
      }
    }
    for (const item of items) seenIds.current.add(item.id)
    initialized.current = true
    setFeed({ items, unreadCount: nextFeed?.unreadCount ?? 0 })
    setError('')
    setLoading(false)
  }, [navigate, toast])

  const refresh = useCallback(async () => {
    const nextFeed = await getNotifications()
    applyFeed(nextFeed)
    return nextFeed
  }, [applyFeed])

  useEffect(() => {
    let active = true
    const load = async () => {
      try {
        const nextFeed = await getNotifications()
        if (!active) return
        applyFeed(nextFeed)
      } catch (loadError) {
        if (active) {
          setError(loadError.message || 'Impossible de charger les notifications.')
          setLoading(false)
          console.warn('Impossible de charger les notifications.', loadError)
        }
      }
    }

    if (browserPermission === 'granted') {
      ensureNotificationServiceWorker()
    }
    load()
    const timer = window.setInterval(load, REFRESH_INTERVAL_MS)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [applyFeed, browserPermission, toast])

  const markRead = useCallback(async (id) => {
    await markNotificationRead(id)
    const readAt = new Date().toISOString()
    setFeed((current) => {
      const notification = current.items.find((item) => item.id === id)
      return {
        items: current.items.map((item) => item.id === id ? { ...item, readAt } : item),
        unreadCount: Math.max(0, current.unreadCount - (notification && !notification.readAt ? 1 : 0)),
      }
    })
  }, [])

  const removeNotification = useCallback(async (id) => {
    await deleteNotification(id)
    setFeed((current) => {
      const notification = current.items.find((item) => item.id === id)
      return {
        items: current.items.filter((item) => item.id !== id),
        unreadCount: Math.max(0, current.unreadCount - (notification && !notification.readAt ? 1 : 0)),
      }
    })
  }, [])

  const markAllRead = useCallback(async () => {
    await markAllNotificationsRead()
    const readAt = new Date().toISOString()
    setFeed((current) => ({
      items: current.items.map((item) => item.readAt ? item : { ...item, readAt }),
      unreadCount: 0,
    }))
  }, [])

  const requestBrowserPermission = useCallback(async () => {
    const result = await requestBrowserNotificationPermission()
    setBrowserPermission(result)
    if (result === 'granted') {
      toast('Notifications sur cet appareil activées.', { variant: 'success' })
      showBrowserNotification({
        title: 'Notifications activées',
        body: 'Vous recevrez vos nouveaux vœux et alertes directement ici.',
        tag: 'tbf-notif-enabled',
      })
    } else if (result === 'denied') {
      toast('Notifications bloquées dans les réglages du navigateur.', { variant: 'error' })
    } else if (result === 'unsupported') {
      toast('Les notifications navigateur nécessitent HTTPS (ou localhost) et un navigateur compatible.', { variant: 'error' })
    }
    return result
  }, [toast])

  return (
    <DashboardNotificationsContext.Provider value={{
      ...feed,
      error,
      loading,
      refresh,
      markRead,
      markAllRead,
      removeNotification,
      browserPermission,
      requestBrowserPermission,
    }}>
      {children}
    </DashboardNotificationsContext.Provider>
  )
}
