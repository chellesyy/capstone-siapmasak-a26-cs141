/** Every network call in the app goes through this file. */
import { client } from './client'
const data = (p) => p.then((r) => r.data)
export const api = {
  login: (body) => data(client.post('/auth/login', body)),
  dashboard: (date) => data(client.get('/dashboard', { params: { date } })),
  analytics: (days, branchId) => data(client.get('/analytics', { params: { days, branchId } })),
  recommendations: (branchId, date) => data(client.get('/recommendations', { params: { branchId, date } })),
  reportExists: (branchId, date) => data(client.get('/reports', { params: { branchId, date } })),
  saveReport: (body) => data(client.post('/reports', body)),
  uploadMenuImage: (id, file) => { const f = new FormData(); f.append('image', file); return data(client.post(`/menus/${id}/image`, f, { timeout: 60000 })) },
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
  uploadBranchImage: (id, file) => { const f = new FormData(); f.append('image', file); return data(client.post(`/branches/${id}/image`, f, { timeout: 60000 })) },
  removeBranchImage: (id) => data(client.delete(`/branches/${id}/image`)),
  save: (resource, { id, ...body }) => data(id ? client.put(`/${resource}/${id}`, body) : client.post(`/${resource}`, body)),
}
