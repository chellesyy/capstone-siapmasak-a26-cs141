import { Navigate, Outlet } from 'react-router-dom'

export default function RutePrivat() {
  const token = localStorage.getItem('token')
  return token ? <Outlet /> : <Navigate to="/login" replace />
}