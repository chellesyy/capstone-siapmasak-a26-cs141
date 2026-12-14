import axios from 'axios'
export const client = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api/v1',
  timeout: 15000,
})
client.interceptors.request.use((c) => {
  const token = sessionStore.get()?.token
  if (token) c.headers.Authorization = `Bearer ${token}`
  return c
})

let memory = null
export const sessionStore = {
  get() {
    try {
      const current = JSON.parse(localStorage.getItem('sm.session')) ?? memory
      if (current?.token === 'mock-token') { this.set(null); return null }
      return current
    } catch { return memory }
  },
  set(v) { memory = v; try { v ? localStorage.setItem('sm.session', JSON.stringify(v)) : localStorage.removeItem('sm.session') } catch { /* storage unavailable */ } },
}
