import axios from 'axios'
import { mockAdapter } from './mockAdapter'

export const useMock = import.meta.env.VITE_USE_MOCK === 'true'
export const client = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api/v1',
  timeout: 15000,
  ...(useMock && { adapter: mockAdapter }),
})
client.interceptors.request.use((c) => {
  const token = sessionStore.get()?.token
  if (token) c.headers.Authorization = `Bearer ${token}`
  return c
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
