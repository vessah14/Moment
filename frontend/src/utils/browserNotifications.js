const ICON_URL = '/icon-192.png'
let swRegistrationPromise = null

export function getBrowserNotificationPermission() {
  if (typeof window === 'undefined' || typeof window.Notification === 'undefined') {
    return 'unsupported'
  }
  return window.Notification.permission ?? 'default'
}

export async function ensureNotificationServiceWorker() {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null
  if (!swRegistrationPromise) {
    swRegistrationPromise = navigator.serviceWorker
      .register('/sw.js')
      .then(() => navigator.serviceWorker.ready)
      .catch(() => null)
  }
  return swRegistrationPromise
}

export async function requestBrowserNotificationPermission() {
  if (typeof window === 'undefined' || typeof window.Notification === 'undefined') {
    return 'unsupported'
  }
  try {
    const result = await window.Notification.requestPermission()
    if (result === 'granted') {
      await ensureNotificationServiceWorker()
    }
    return result
  } catch {
    return getBrowserNotificationPermission()
  }
}

export async function showBrowserNotification({ title, body, link, tag, onNavigate } = {}) {
  if (getBrowserNotificationPermission() !== 'granted') return null

  const options = {
    body: body || '',
    icon: ICON_URL,
    badge: ICON_URL,
    tag: tag || undefined,
    data: { link: link || '/dashboard/notifications' },
  }

  // Sur Android Chrome et plusieurs navigateurs mobiles, new Notification() échoue :
  // ServiceWorkerRegistration.showNotification() est la méthode standard.
  const registration = await ensureNotificationServiceWorker()
  if (registration?.showNotification) {
    try {
      await registration.showNotification(title || 'TBF Moment', options)
      return registration
    } catch {
      // repli sur window.Notification ci-dessous
    }
  }

  try {
    const notification = new window.Notification(title || 'TBF Moment', {
      body: options.body,
      icon: ICON_URL,
      tag: options.tag,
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
    return null
  }
}
