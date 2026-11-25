import apiClient from '../lib/axios'
import cabangMock from '../mocks/cabang.json'
import menuMock from '../mocks/menu.json'
import parseMock from '../mocks/parse.json'
import rekapHarianMock from '../mocks/rekap-harian.json'
import rekapTerbuangMock from '../mocks/rekap-terbuang.json'
import rencanaMock from '../mocks/rencana.json'

const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true'

const jeda = (data) =>
  new Promise((resolve) => setTimeout(() => resolve(data), 150))

export const api = {
  async login(email, password) {
    if (USE_MOCK) {
      if (email && password) return jeda({ token: 'mock-jwt-token' })
      throw new Error('Kredensial salah')
    }
    const res = await apiClient.post('/api/v1/auth/login', { email, password })
    return res.data
  },

  async getCabang() {
    if (USE_MOCK) return jeda(cabangMock)
    const res = await apiClient.get('/api/v1/cabang')
    return res.data
  },

  async getMenu() {
    if (USE_MOCK) return jeda(menuMock)
    const res = await apiClient.get('/api/v1/menu')
    return res.data
  },

  async tambahMenu(payload) {
    if (USE_MOCK) return jeda({ id: Date.now().toString(), ...payload })
    const res = await apiClient.post('/api/v1/menu', payload)
    return res.data
  },

  async ubahMenu(id, payload) {
    if (USE_MOCK) return jeda({ id, ...payload })
    const res = await apiClient.patch(`/api/v1/menu/${id}`, payload)
    return res.data
  },

  async parseLaporan(teks) {
    if (USE_MOCK) return jeda(parseMock)
    const res = await apiClient.post('/api/v1/laporan/parse', { teks })
    return res.data
  },

  async simpanLaporan(payload) {
    if (USE_MOCK) return jeda({ id: Date.now(), ...payload, status: 'final' })
    const res = await apiClient.post('/api/v1/laporan', payload)
    return res.data
  },

  async getRekapTerbuang(params) {
    if (USE_MOCK) return jeda(rekapTerbuangMock)
    const res = await apiClient.get('/api/v1/rekap/terbuang', { params })
    return res.data
  },

  async getRekapHarian(params) {
    if (USE_MOCK) return jeda(rekapHarianMock)
    const res = await apiClient.get('/api/v1/rekap/harian', { params })
    return res.data
  },

  async getRencana(params) {
    if (USE_MOCK) return jeda(rencanaMock)
    const res = await apiClient.get('/api/v1/rencana', { params })
    return res.data
  },
}