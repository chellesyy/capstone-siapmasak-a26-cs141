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
  parseReport: (body) => data(client.post('/reports/parse', body)),
  list: (resource) => data(client.get(`/${resource}`)),
  save: (resource, { id, ...body }) => data(id ? client.put(`/${resource}/${id}`, body) : client.post(`/${resource}`, body)),
}
