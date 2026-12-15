import { apiFetch, clearCurrentUser, clearToken, setCurrentUser, setToken, getToken } from './client'

// remember : « Se souvenir de moi » (par défaut) ; décoché, la session se ferme avec le navigateur.
export async function login({ email, password, remember = true }) {
  const result = await apiFetch('/users/login', {
    method: 'POST',
    auth: false,
    body: { email, password, rememberMe: remember },
  })
  setToken(result.token, { persist: remember })
  setCurrentUser(result.utilisateur)
  return result
}

async function authenticateWithGoogle(accessToken, endpoint) {
  const result = await apiFetch(endpoint, {
    method: 'POST',
    auth: false,
    body: { accessToken },
  })
  setToken(result.token, { persist: true })
  setCurrentUser(result.utilisateur)
  return result
}

// Une connexion ne crée jamais de compte ; l'inscription Google a sa route dédiée.
export function loginWithGoogle(accessToken) {
  return authenticateWithGoogle(accessToken, '/users/oauth/google')
}

export function signupWithGoogle(accessToken) {
  return authenticateWithGoogle(accessToken, '/users/oauth/google/signup')
}

export async function register({ fullName, email, phone, password, confirmPassword }) {
  return apiFetch('/users/register', {
    method: 'POST',
    auth: false,
    body: {
      fullName,
      email,
      phone: phone || null,
      password,
      confirmPassword,
    },
  })
}

// Déconnexion : le serveur révoque la session tout de suite (le jeton ne peut plus
// servir, même copié). Envoi sans attendre la réponse : la déconnexion locale est immédiate.
export function logout() {
  const token = getToken()
  if (token) {
    fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5146/api'}/session/logout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      keepalive: true,
    }).catch(() => {})
  }
  clearToken()
  clearCurrentUser()
}

export async function requestPasswordReset(email) {
  await apiFetch('/users/forgot-password', {
    method: 'POST',
    auth: false,
    body: { email },
  })
}

export async function resetPassword({ token, newPassword, confirmPassword }) {
  await apiFetch('/users/reset-password', {
    method: 'POST',
    auth: false,
    body: { token, newPassword, confirmPassword },
  })
}

// Renvoi du lien de confirmation sans être connecté : réponse identique que l'adresse
// ait un compte ou non.
export function resendVerificationByEmail(email) {
  return apiFetch('/users/resend-verification', { method: 'POST', auth: false, body: { email } })
}
