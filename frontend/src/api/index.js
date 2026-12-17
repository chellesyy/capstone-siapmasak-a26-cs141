/** Every network call in the app goes through this file. */
import { client, useMock } from './client'
const data = (p) => p.then((r) => r.data)
const sendImage = (url, file) => data(client.post(url, file, { headers: { 'Content-Type': file.type }, timeout: 60000 }))
const numericBranchId = (id) => {
  const value = String(id)
  const match = value.match(/^c?(\d+)$/i)
  return match ? Number(match[1]) : id
}
export const api = {
  login: (body) => data(client.post('/auth/login', body)),
  chat: (teks, cabangId, messageId) => data(client.post('/tanya', {
    teks, kanal: 'web', ...(cabangId ? { cabang_id: cabangId } : {}), ...(messageId ? { messageId } : {}),
  }, { timeout: 65000 })),
  dashboard: (date) => data(client.get('/dashboard', { params: { date } })),
  analytics: (days, branchId, filters) => data(client.get('/analytics', { params: { days, branchId, ...filters } })),
  recommendations: (branchId, date) => data(client.get('/recommendations', { params: { branchId, date } })),
  reportExists: (branchId, date) => data(client.get('/reports', { params: { branchId, date } })),
  saveReport: (body) => data(client.post('/reports', body)),
  readReportPhoto: (file, branchId, date) => data(client.post('/reports/ocr', file, {
    params: { branchId, date }, headers: { 'Content-Type': file.type }, timeout: 80000,
  })),
  transcribeReport: (file, branchId, date) => data(client.post('/reports/transcription', file, {
    params: { branchId, date }, headers: { 'Content-Type': file.type }, timeout: 80000,
  })),
  saveGroupOrder: (body) => data(client.put('/group-orders', body)),
  weeklySummary: () => data(client.get('/weekly-summary', { timeout: 16000 })),
  issues: () => data(client.get('/branch-issues')),
  markIssueRead: (id) => data(client.patch(`/branch-issues/${id}`)),
  compareSop: (text) => data(client.post('/sop-comparison', { text }, { timeout: 46000 })),
  draft: ({ teks, cabang_id, tanggal }) => data(client.post('/laporan/draft', {
    teks,
    cabang_id: useMock ? cabang_id : numericBranchId(cabang_id),
    tanggal,
    sumber: 'web',
  }, { timeout: 65000 })),
  ubahLaporan: (id, body) => data(client.put(`/laporan/${id}`, body)),
  konfirmasi: (id) => data(client.post(`/laporan/${id}/konfirmasi`)),
  uploadMenuImage: (id, file) => sendImage(`/menus/${id}/image`, file),
  removeMenuImage: (id) => data(client.delete(`/menus/${id}/image`)),
  changeEmail: (body) => data(client.put('/auth/email', body)),
  changePassword: (body) => data(client.put('/auth/password', body)),
  changeProfile: (body) => data(client.put('/auth/profile', body)),
  me: () => data(client.get('/auth/me')),
  accounts: () => data(client.get('/akun')),
  createAccount: (body) => data(client.post('/akun', body)),
  updateAccount: (id, body) => data(client.put(`/akun/${id}`, body)),
  setAccountStatus: (id, aktif) => data(client.patch(`/akun/${id}/status`, { aktif })),
  resetAccountPassword: (id, password) => data(client.post(`/akun/${id}/reset-password`, { password })),
  list: (resource) => data(client.get(`/${resource}`)),
  remove: (resource, id) => data(client.delete(`/${resource}/${id}`)),
  branchMonitoring: (id, from, to) => data(client.get(`/branches/${id}/monitoring`, { params: { from, to } })),
  landingMenus: () => data(client.get('/public/menus', { publicRequest: true })),
  uploadBranchImage: (id, file) => sendImage(`/branches/${id}/image`, file),
  removeBranchImage: (id) => data(client.delete(`/branches/${id}/image`)),
  save: (resource, { id, ...body }) => data(id ? client.put(`/${resource}/${id}`, body) : client.post(`/${resource}`, body)),
}
