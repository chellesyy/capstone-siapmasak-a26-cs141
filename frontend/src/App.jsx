import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { sessionStore } from './api/client'
import Layout from './components/Layout'
import Login from './pages/Login'
import Beranda from './pages/Beranda'
import Grafik from './pages/Grafik'
import Rencana from './pages/Rencana'
import Tempel from './pages/Tempel'
import MenuPage from './pages/MenuPage'
import CabangPage from './pages/CabangPage'
import CabangDetail from './pages/CabangDetail'
import RincianCabang from './pages/RincianCabang'

import Akun from './pages/Akun'
import ManajemenAkun from './pages/ManajemenAkun'

function Private() {
  const loc = useLocation()
  return sessionStore.get() ? <Layout key="app" /> : <Navigate to="/login" replace state={{ from: loc.pathname }} />
}
function OwnerOnly({ children }) {
  return sessionStore.get()?.user?.role === 'pemilik'
    ? children
    : <Navigate to="/akun" replace />
}
export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<Private />}>
        <Route index element={<Beranda />} />
        <Route path="akun" element={<Akun />} />
        <Route path="manajemen-akun" element={<OwnerOnly><ManajemenAkun /></OwnerOnly>} />
        <Route path="grafik" element={<Grafik />} />
        <Route path="rencana" element={<Rencana />} />
        <Route path="tempel" element={<Tempel />} />
        <Route path="data-master/menu" element={<MenuPage />} />
        <Route path="data-master/cabang" element={<CabangPage />} />
        <Route path="cabang/:id" element={<CabangDetail />} />
        <Route path="rincian-cabang" element={<RincianCabang />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
