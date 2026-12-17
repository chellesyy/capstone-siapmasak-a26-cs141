import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { sessionStore } from './api/client'
import Layout from './components/Layout'
import LandingPage from './pages/LandingPage'
import Login from './pages/Login'
import Beranda from './pages/Beranda'
import Grafik from './pages/Grafik'
import Operasional from './pages/Operasional'
import Rencana from './pages/Rencana'
import Tempel from './pages/Tempel'
import MenuPage from './pages/MenuPage'
import CabangPage from './pages/CabangPage'
import CabangDetail from './pages/CabangDetail'
import RincianCabang from './pages/RincianCabang'
import MenuCabang from './pages/MenuCabang'

import Akun from './pages/Akun'
import ManajemenAkun from './pages/ManajemenAkun'

function Private() {
  const loc = useLocation()
  if (sessionStore.get()) return <Layout key="app" />
  return <Navigate to="/login" replace state={{ from: loc.pathname }} />
}
function OwnerOnly({ children }) {
  return sessionStore.get()?.user?.role === 'pemilik'
    ? children
    : <Navigate to="/akun" replace />
}
function BranchOnly({ children }) {
  return sessionStore.get()?.user?.role === 'kepala_cabang'
    ? children
    : <Navigate to="/data-master/menu" replace />
}
export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<Login />} />
      <Route element={<Private />}>
        <Route path="beranda" element={<Beranda />} />
        <Route path="akun" element={<Akun />} />
        <Route path="manajemen-akun" element={<OwnerOnly><ManajemenAkun /></OwnerOnly>} />
        <Route path="grafik" element={<OwnerOnly><Grafik /></OwnerOnly>} />
        <Route path="rencana" element={<Rencana />} />
        <Route path="operasional" element={<OwnerOnly><Operasional /></OwnerOnly>} />
        <Route path="tempel" element={<Tempel />} />
        <Route path="menu-cabang" element={<BranchOnly><MenuCabang /></BranchOnly>} />
        <Route path="data-master/menu" element={<OwnerOnly><MenuPage /></OwnerOnly>} />
        <Route path="data-master/cabang" element={<OwnerOnly><CabangPage /></OwnerOnly>} />
        <Route path="cabang/:id" element={<CabangDetail />} />
        <Route path="rincian-cabang" element={<RincianCabang />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
