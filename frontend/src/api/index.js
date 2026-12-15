/** Every network call in the app goes through this file. */
import { client } from './client'
const data = (p) => p.then((r) => r.data)
const sendImage = (url, file) => data(client.post(url, file, { headers: { 'Content-Type': file.type }, timeout: 60000 }))
export const api = {
  login: (body) => data(client.post('/auth/login', body)),
  dashboard: (date) => data(client.get('/dashboard', { params: { date } })),
  analytics: (days, branchId) => data(client.get('/analytics', { params: { days, branchId } })),
  recommendations: (branchId, date) => data(client.get('/rencana', { params: { branchId, date } })).then((plan) => plan.items),
  reportExists: (branchId, date) => data(client.get('/reports', { params: { branchId, date } })),
  saveReport: (body) => data(client.post('/reports', body)),
  parseReport: (body) => data(client.post('/reports/parse', body, { timeout: 65000 })),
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
  uploadBranchImage: (id, file) => sendImage(`/branches/${id}/image`, file),
  removeBranchImage: (id) => data(client.delete(`/branches/${id}/image`)),
  save: (resource, { id, ...body }) => data(id ? client.put(`/${resource}/${id}`, body) : client.post(`/${resource}`, body)),
}
