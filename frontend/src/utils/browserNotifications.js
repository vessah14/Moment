const ICON_URL = '/icon-192.png'

export function getBrowserNotificationPermission() {
  if (typeof window === 'undefined' || typeof window.Notification === 'undefined') {
    return 'unsupported'
  }
  return window.Notification.permission ?? 'default'
}

export async function requestBrowserNotificationPermission() {
  if (typeof window === 'undefined' || typeof window.Notification === 'undefined') {
    return 'unsupported'
  }
  try {
    return await window.Notification.requestPermission()
  } catch {
    return getBrowserNotificationPermission()
  }
}

export function showBrowserNotification({ title, body, link, tag, onNavigate } = {}) {
  if (getBrowserNotificationPermission() !== 'granted') return null
  try {
    const notification = new window.Notification(title || 'TBF Moment', {
      body: body || '',
      icon: ICON_URL,
      tag: tag || undefined,
    })
    notification.onclick = () => {
      try {
        window.focus()
      } catch {
        // ignore focus restriction
      }
      if (link && typeof onNavigate === 'function') {
        onNavigate(link)
      }
      notification.close?.()
    }
    return notification
  } catch {
    // Certains navigateurs mobiles bloquent new Notification() hors service worker.
    return null
  }
}
