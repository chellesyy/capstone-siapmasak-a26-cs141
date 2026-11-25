import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../api'

export default function Login() {
  const nav = useNavigate()
  const [email, setEmail] = useState('pemilik@khatibsulaiman.id')
  const [password, setPassword] = useState('')
  const [pesan, setPesan] = useState('')
  const [memuat, setMemuat] = useState(false)

  async function masuk(e) {
    e.preventDefault()
    setMemuat(true)
    setPesan('')
    try {
      const r = await api.login(email, password)
      localStorage.setItem('token', r.token)
      nav('/')
    } catch {
      setPesan('Email atau password salah.')
    } finally {
      setMemuat(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#F4F6F3] text-base text-[#22302B]">
      <form
        onSubmit={masuk}
        className="mx-auto flex w-full max-w-[360px] flex-col gap-5 px-6 pt-24"
      >
        <span className="text-[28px] font-bold tracking-tight text-[#2F6F5E]">
          Siap<span className="font-medium text-[#22302B]">Masak</span>
        </span>

        <div>
          <h1 className="m-0 text-[26px] font-bold leading-tight tracking-tight text-[#22302B]">
            Masuk
          </h1>
          <p className="mt-1.5 mb-0 text-[#5B6B65]">
            Pantau sisa lauk dan uang terbuang di semua cabang.
          </p>
        </div>

        <div>
          <label className="mb-1.5 block font-semibold text-[#22302B]">Email</label>
          <input
            className="min-h-12 w-full rounded-lg border border-[#8A8477] bg-[#FFFFFF] px-3 text-base text-[#22302B]"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        <div>
          <label className="mb-1.5 block font-semibold text-[#22302B]">Password</label>
          <input
            className="min-h-12 w-full rounded-lg border border-[#8A8477] bg-[#FFFFFF] px-3 text-base text-[#22302B]"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>

        <button
          type="submit"
          disabled={memuat}
          className="min-h-12 w-full rounded-lg border-0 bg-[#2F6F5E] text-base font-semibold text-white"
        >
          {memuat ? 'Memproses...' : 'Masuk'}
        </button>

        {pesan && (
          <div
            role="alert"
            className="rounded-lg bg-[#F9E1DD] px-3.5 py-3 font-semibold text-[#B4443A]"
          >
            {pesan}
          </div>
        )}

        <p className="mt-16 mb-0 text-[#5B6B65]">
          Pondok Ikan Bakar Khatib Sulaiman
        </p>
      </form>
    </div>
  )
}