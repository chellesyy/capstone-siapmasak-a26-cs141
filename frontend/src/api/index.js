import axios from 'axios';
import rekapHarian from '../mocks/rekap-harian.json';
import rekapTerbuang from '../mocks/rekap-terbuang.json';
import rencana from '../mocks/rencana.json';
import parse from '../mocks/parse.json';
import menu from '../mocks/menu.json';
import cabang from '../mocks/cabang.json';

const MOCK = import.meta.env.VITE_USE_MOCK === 'true';
const tunda = (data) => new Promise((ok) => setTimeout(() => ok(structuredClone(data)), 400));

const http = axios.create({ baseURL: `${import.meta.env.VITE_API_URL}/api/v1` });
http.interceptors.request.use((c) => {
  const t = localStorage.getItem('token');
  if (t) c.headers.Authorization = `Bearer ${t}`;
  return c;
});
http.interceptors.response.use((r) => r, (e) => {
  if (e.response?.status === 401) { localStorage.removeItem('token'); window.location.href = '/login'; }
  return Promise.reject(e);
});
const ambil = (p) => p.then((r) => r.data);

export const api = {
  login: (email, password) => MOCK ? tunda({ token: 'mock', nama: 'Pemilik' }) : ambil(http.post('/auth/login', { email, password })),
  cabang: () => MOCK ? tunda(cabang) : ambil(http.get('/cabang')),
  rekapHarian: (tanggal) => MOCK ? tunda(rekapHarian) : ambil(http.get('/rekap/harian', { params: { tanggal } })),
  rekapTerbuang: (dari, sampai) => MOCK ? tunda(rekapTerbuang) : ambil(http.get('/rekap/terbuang', { params: { dari, sampai } })),
  rencana: (cabang_id, tanggal) => MOCK ? tunda(rencana) : ambil(http.get('/rencana', { params: { cabang_id, tanggal } })),
  draft: (body) => MOCK ? tunda({ laporan_id: 1, status: 'draft', ...parse }) : ambil(http.post('/laporan/draft', { ...body, sumber: 'web' })),
  ubahLaporan: (id, body) => MOCK ? tunda({ ok: true }) : ambil(http.put(`/laporan/${id}`, body)),
  konfirmasi: (id) => MOCK ? tunda({ status: 'final' }) : ambil(http.post(`/laporan/${id}/konfirmasi`)),
  menu: () => MOCK ? tunda(menu) : ambil(http.get('/menu')),
  simpanMenu: (m) => MOCK ? tunda(m) : ambil(m.baru ? http.post('/menu', m) : http.put(`/menu/${m.id}`, m)),
};