import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  getBrowserNotificationPermission,
  requestBrowserNotificationPermission,
  showBrowserNotification,
} from './browserNotifications'

describe('browserNotifications', () => {
  const originalWindow = globalThis.window
  const originalNotification = globalThis.Notification

  afterEach(() => {
    if (originalWindow === undefined) delete globalThis.window
    else globalThis.window = originalWindow
    if (originalNotification === undefined) delete globalThis.Notification
    else globalThis.Notification = originalNotification
    vi.restoreAllMocks()
  })

  it('returns unsupported when Notification API is missing', async () => {
    delete globalThis.window
    delete globalThis.Notification
    expect(getBrowserNotificationPermission()).toBe('unsupported')
    await expect(requestBrowserNotificationPermission()).resolves.toBe('unsupported')
    await expect(showBrowserNotification({ title: 'Vœu' })).resolves.toBeNull()
  })

  it('creates an OS notification when permission is granted and navigates on click', async () => {
    const instance = { close: vi.fn(), onclick: null }
    const NotificationMock = vi.fn(function () {
      return instance
    })
    NotificationMock.permission = 'granted'
    globalThis.window = { Notification: NotificationMock, focus: vi.fn() }
    globalThis.Notification = NotificationMock

    const onNavigate = vi.fn()
    const created = await showBrowserNotification({
      title: "Nouveau message dans le livre d'or",
      body: 'Alice a laissé un vœu.',
      link: '/dashboard/livre-dor',
      tag: 'n-1',
      onNavigate,
    })

    expect(created).toBe(instance)
    expect(NotificationMock).toHaveBeenCalledWith("Nouveau message dans le livre d'or", {
      body: 'Alice a laissé un vœu.',
      icon: '/icon-192.png',
      tag: 'n-1',
    })

    instance.onclick()
    expect(onNavigate).toHaveBeenCalledWith('/dashboard/livre-dor')
    expect(instance.close).toHaveBeenCalled()
  })
})
