import { Routes, Route } from 'react-router-dom'
import { Toaster } from '@/components/ui/sonner'
import Layout from './components/Layout'
import RutePrivat from './components/RutePrivat'
import Login from './pages/Login'
import Beranda from './pages/Beranda'
import Grafik from './pages/Grafik'
import Rencana from './pages/Rencana'
import TempelLaporan from './pages/TempelLaporan'
import DataMenu from './pages/DataMenu'

export default function App() {
  return (
    <>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route element={<RutePrivat />}>
          <Route element={<Layout />}>
            <Route path="/" element={<Beranda />} />
            <Route path="/grafik" element={<Grafik />} />
            <Route path="/rencana" element={<Rencana />} />
            <Route path="/tempel" element={<TempelLaporan />} />
            <Route path="/menu" element={<DataMenu />} />
          </Route>
        </Route>
      </Routes>
      <Toaster />
    </>
  )
}