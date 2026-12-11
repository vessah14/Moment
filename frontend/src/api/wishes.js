import { deviceId, logoFile } from '../utils/wishes'
import { apiFetch } from './client'

const post = (path, body) => apiFetch(`/wishes${path}`, { method: 'POST', body })
const publicPost = (path, body, headers) => apiFetch(`/public/wishes/${path}`, { method: 'POST', body, headers, auth: false })

// Propriétaire du lien (connecté).
export const getMyWishes = () => apiFetch('/wishes')
export const createWishPage = (dto) => post('/page', dto)
export const updateWishPage = (patch) => apiFetch('/wishes/page', { method: 'PUT', body: patch })
export const uploadWishLogo = (dataUrl) => {
  const body = new FormData()
  body.append('file', logoFile(dataUrl))
  return post('/page/logo', body)
}
export const uploadWishPhoto = (file) => {
  const body = new FormData()
  body.append('file', file)
  return post('/page/photo', body)
}
export const deleteWishPhoto = () => apiFetch('/wishes/page/photo', { method: 'DELETE' })
export const deleteWish = (id) => apiFetch(`/wishes/${id}`, { method: 'DELETE' })
export const markWishRead = (id) => post(`/${id}/read`)
export const thankWish = (id) => post(`/${id}/thank`)
export const blockWishAuthor = (id) => post(`/${id}/block`)
export const reportWish = (id) => post(`/${id}/report`)
export const orderWishPrint = (dto) => post('/orders', dto)

// Visiteurs, sans compte.
export const checkWishSlug = (slug) => apiFetch(`/public/wishes/available/${encodeURIComponent(slug)}`, { auth: false })
export const getPublicWishPage = (slug) => apiFetch(`/public/wishes/${encodeURIComponent(slug)}`, { auth: false })
export const sendWish = (slug, dto) => publicPost(encodeURIComponent(slug), dto, { 'X-Device-Id': deviceId() })
export const reportWishPage = (slug) => publicPost(`${encodeURIComponent(slug)}/report`)
export const getWishStatuses = (tokens) => publicPost('status', { tokens })
export const stopWishAlerts = (token) => publicPost('unsubscribe', { token })
