import { apiFetch } from './client'

export function getMyWishes() {
  return apiFetch('/wishes')
}

export function createWishPage(displayName) {
  return apiFetch('/wishes/page', { method: 'POST', body: { displayName } })
}

export function setWishPageOpen(isOpen) {
  return apiFetch('/wishes/page', { method: 'PUT', body: { isOpen } })
}

export function deleteWish(id) {
  return apiFetch(`/wishes/${id}`, { method: 'DELETE' })
}

export function getPublicWishPage(slug) {
  return apiFetch(`/public/wishes/${encodeURIComponent(slug)}`, { auth: false })
}

export function sendWish(slug, dto) {
  return apiFetch(`/public/wishes/${encodeURIComponent(slug)}`, { method: 'POST', body: dto, auth: false })
}
