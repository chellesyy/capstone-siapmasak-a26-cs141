import axios from 'axios'
import { mockAdapter } from './mockAdapter'

export const useMock = import.meta.env.VITE_USE_MOCK === 'true'
const configuredApiUrl = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '')
const apiBaseUrl = configuredApiUrl
  ? `${configuredApiUrl.replace(/\/api(?:\/v1)?$/i, '')}/api/v1`
  : '/api/v1'

export const browserHistoryScope = useMock ? 'mock' : [apiBaseUrl, import.meta.env.VITE_SIAPMASAK_DATASET || 'operational']
export const client = axios.create({
  baseURL: apiBaseUrl,
  timeout: 15000,
  ...(useMock && { adapter: mockAdapter }),
})
client.interceptors.request.use((c) => {
  const token = c.publicRequest ? null : sessionStore.get()?.token
  if (token) c.headers.Authorization = `Bearer ${token}`
  return c
})
client.interceptors.response.use((response) => response, (error) => {
  const message = error.response?.data?.message || error.response?.data?.error || ''
  if (!error.config?.publicRequest && error.response?.status === 401 && /token|silakan login|akun tidak aktif|kedaluwarsa/i.test(message)) {
    sessionStore.set(null)
    if (window.location.pathname !== '/login') window.location.assign('/login')
  }
  return Promise.reject(error)
})

let memory = null
function normalizeRole(role) {
  const value = String(role || '').trim().toLowerCase().replace(/[\s-]+/g, '_')
  if (['pemilik', 'pemilik_usaha', 'owner'].includes(value)) return 'pemilik'
  if (['kepala_cabang', 'branch_manager'].includes(value)) return 'kepala_cabang'
  return value
}

function normalizeSession(session) {
  if (!session?.user) return session
  const role = normalizeRole(session.user.role)
  return role === session.user.role ? session : { ...session, user: { ...session.user, role } }
}

export const sessionStore = {
  get() {
    try {
      const current = JSON.parse(localStorage.getItem('sm.session')) ?? memory
      if (!useMock && current?.token?.startsWith('mock-')) {
        this.set(null)
        return null
      }
      const session = normalizeSession(current)
      memory = session
      if (session) localStorage.setItem('sm.session', JSON.stringify(session))
      return session
    } catch { return normalizeSession(memory) }
  },
  set(v) {
    memory = normalizeSession(v)
    try { memory ? localStorage.setItem('sm.session', JSON.stringify(memory)) : localStorage.removeItem('sm.session') } catch { /* storage unavailable */ }
  },
}
