import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, Eye, EyeOff } from 'lucide-react'
import { api } from '@/api'
import { sessionStore, useMock } from '@/api/client'
import { Logo } from '@/components/Layout'
import { Bowl } from '@/components/art'
import { Button } from '@/components/ui/button'

export default function Login() {
  const go = useNavigate(), loc = useLocation()
  const [form, set] = useState({ email: '', password: '' })
  const [show, setShow] = useState(false), [error, setError] = useState(''), [busy, setBusy] = useState(false)
  async function submit(e) {
    e.preventDefault()
    if (!/^\S+@\S+\.\S+$/.test(form.email)) return setError('Masukkan alamat email yang valid.')
    if (!form.password) return setError('Masukkan kata sandi.')
    setBusy(true); setError('')
    try { sessionStore.set(await api.login(form)); go(loc.state?.from || '/', { replace: true }) }
    catch (err) { setError(err.response?.data?.message || 'Tidak bisa masuk. Coba lagi.'); setBusy(false) }
  }
  return (
    <div className="grid min-h-dvh place-items-center bg-gradient-to-br from-mint via-ivory to-peach p-4">
      <div className="rise grid w-full max-w-4xl overflow-hidden rounded-[32px] bg-white shadow-lift md:grid-cols-2">
        <div className="relative overflow-hidden bg-gradient-to-br from-mint to-[#C6EAD6] p-6 md:flex md:flex-col md:p-9">
          <Logo />
          <p className="mt-5 max-w-[15rem] text-2xl font-extrabold leading-tight tracking-tight text-forest md:mt-10 md:max-w-xs md:text-4xl">Masak pas, sisa berkurang.</p>
          <p className="mt-3 hidden max-w-xs text-sm text-forest/80 md:block">Pantau semua cabang, catat sisa lauk, dan rencanakan porsi besok.</p>
          <Bowl className="absolute -bottom-2 -right-3 w-28 md:static md:mx-auto md:mt-auto md:w-72 md:pt-6" />
        </div>
        <form onSubmit={submit} noValidate className="grid content-center gap-4 p-6 md:p-10">
          <div><h1 className="text-title">Masuk</h1><p className="mt-1 text-sm text-soft">Gunakan akun usaha Anda.</p></div>
          <label><span className="label">Email</span><input className="field" type="email" autoComplete="username" placeholder="nama@usaha.id" value={form.email} onChange={(e) => set({ ...form, email: e.target.value })} /></label>
          <div><label className="label" htmlFor="pw">Kata sandi</label>
            <div className="relative"><input id="pw" className="field pr-12" type={show ? 'text' : 'password'} autoComplete="current-password" value={form.password} onChange={(e) => set({ ...form, password: e.target.value })} />
              <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'} className="absolute right-1 top-0.5 grid h-11 w-11 place-items-center text-soft">{show ? <EyeOff size={18} /> : <Eye size={18} />}</button></div></div>
          {error && <p role="alert" className="rounded-field bg-coral-soft px-4 py-3 text-sm font-semibold text-[#9E3424]">{error}</p>}
          <Button type="submit" size="lg" disabled={busy}>{busy ? 'Memeriksa…' : <>Masuk <ArrowRight size={18} /></>}</Button>
          {useMock && <button type="button" onClick={() => set({ email: 'zakrimal@siapmasak.id', password: 'demo1234' })} className="min-h-11 text-sm font-bold text-emerald">Isi akun demo</button>}
        </form>
      </div>
    </div>
  )
}
