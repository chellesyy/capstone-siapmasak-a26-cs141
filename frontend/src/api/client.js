import axios from 'axios'
import { mockAdapter } from './mockAdapter'

export const useMock = import.meta.env.VITE_USE_MOCK === 'true'
export const client = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 15000,
  ...(useMock && { adapter: mockAdapter }),
})
client.interceptors.request.use((c) => {
  const token = sessionStore.get()?.token
  if (token) c.headers.Authorization = `Bearer ${token}`
  return c
})

let memory = null
export const sessionStore = {
  get() { try { return JSON.parse(localStorage.getItem('sm.session')) ?? memory } catch { return memory } },
  set(v) { memory = v; try { v ? localStorage.setItem('sm.session', JSON.stringify(v)) : localStorage.removeItem('sm.session') } catch { /* storage unavailable */ } },
}
