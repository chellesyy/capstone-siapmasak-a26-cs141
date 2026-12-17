import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, Eye, EyeOff } from 'lucide-react'
import culinaryHero from '@/assets/culinary-hero.webp'
import { api } from '@/api'
import { sessionStore } from '@/api/client'
import { Logo } from '@/components/Layout'
import { Button } from '@/components/ui/button'

function BotanicalCornerArt() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute -bottom-3 -right-3 z-0 h-44 w-64 sm:h-52 sm:w-80"
    >
      <svg
        viewBox="0 0 360 220"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="h-full w-full"
        preserveAspectRatio="none"
      >
        <path
          d="M48 220C66 154 128 118 202 106C268 95 314 54 360 12V220H48Z"
          fill="#E0F5E8"
          fillOpacity="0.85"
        />
        <path
          d="M112 220C132 168 184 140 246 124C294 111 330 82 360 54V220H112Z"
          fill="#28745B"
          fillOpacity="0.24"
        />
        <path
          d="M178 220C196 176 238 152 292 132C322 121 344 106 360 90V220H178Z"
          fill="#174C3C"
        />
        <path
          d="M154 212C176 164 224 138 286 118C316 108 340 93 360 76"
          stroke="#28745B"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeOpacity="0.55"
        />
      </svg>
    </div>
  )
}

export default function Login() {
  const go = useNavigate()
  const loc = useLocation()
  const [form, set] = useState({ email: '', password: '' })
  const [show, setShow] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault()
    if (!String(form.email).trim()) {
      return setError('Masukkan email atau username.')
    }
    if (!form.password) {
      return setError('Masukkan kata sandi.')
    }
    setBusy(true)
    setError('')
    try {
      sessionStore.set(await api.login(form))
      go(loc.state?.from || '/beranda', { replace: true })
    } catch (err) {
      setError(err.response?.data?.message || 'Tidak bisa masuk. Coba lagi.')
      setBusy(false)
    }
  }

  return (
    <div className="min-h-dvh overflow-x-hidden bg-gradient-to-br from-mint via-ivory to-sage p-3 sm:p-5 lg:grid lg:place-items-center">
      <div className="rise mx-auto grid w-full max-w-6xl min-w-0 overflow-hidden rounded-2xl border border-forest/10 bg-white shadow-lift sm:rounded-[32px] lg:grid-cols-12">
        <section
          aria-label="Preview landing kuliner SiapMasak"
          className="relative flex min-w-0 flex-col justify-between overflow-hidden bg-gradient-to-br from-[#D7F0E2] via-mint to-[#BEE5D0] p-4 sm:p-8 lg:col-span-7 lg:p-10"
        >
          <BotanicalCornerArt />

          <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
            <div className="rounded-full bg-white/95 px-3.5 py-1.5 shadow-card">
              <Logo />
            </div>
            <span className="max-w-full rounded-full bg-white/85 px-2.5 py-1 text-[10px] font-extrabold text-forest shadow-card sm:px-3 sm:text-xs">
              SiapMasak | UMKM Kuliner
            </span>
          </div>

          <div className="relative z-10 my-4 grid min-w-0 items-center gap-5 sm:my-7 sm:grid-cols-12 sm:gap-6">
            <div className="relative mx-auto w-full max-w-[220px] sm:col-span-6 sm:max-w-none">
              <div className="overflow-hidden rounded-2xl border-4 border-white bg-white shadow-lift transition duration-300 hover:rotate-0 sm:-rotate-6">
                <div className="flex items-center justify-between border-b border-forest/10 bg-sage px-3 py-1.5">
                  <span className="text-[10px] font-extrabold text-forest">siapmasak.id</span>
                  <span className="rounded-full bg-mint px-2 py-0.5 text-[9px] font-bold text-emerald">
                    Live
                  </span>
                </div>
                <div className="aspect-[4/3] w-full overflow-hidden">
                  <img
                    src={culinaryHero}
                    alt="Berbagai hidangan lauk pauk, tumisan, ikan bakar, dan minuman segar di atas meja"
                    className="h-full w-full object-cover object-center"
                  />
                </div>
                <div className="bg-white px-3 py-2.5">
                  <p className="text-xs font-extrabold text-ink">Rekap Porsi &amp; Sisa Lauk</p>
                  <p className="mt-0.5 text-[10px] text-soft">
                    Pantau sisa menu per cabang &amp; atur porsi masak harian.
                  </p>
                </div>
              </div>
            </div>

            <div className="min-w-0 sm:col-span-6">
              <h2 className="text-2xl font-extrabold leading-[1.06] tracking-tight text-forest sm:text-4xl">
                Masak Pas,
                <span className="block text-emerald">Sisa Lauk</span>
                <span className="block text-forest">Berkurang</span>
              </h2>
              <p className="mt-2.5 text-xs font-medium leading-snug text-forest/85 sm:text-sm">
                yang Terencana untuk UMKM Kuliner
              </p>
            </div>
          </div>

          <div className="relative z-10 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] font-bold text-forest/80 sm:text-xs">
            <span>Pantau Cabang • Analisa Sisa</span>
          </div>
        </section>

        <form
          onSubmit={submit}
          noValidate
          className="flex min-w-0 flex-col justify-center gap-4 bg-white p-5 sm:p-8 lg:col-span-5 lg:p-10"
        >
          <div>
            <h1 className="text-title text-ink">Masuk</h1>
            <p className="mt-1 text-sm text-soft">Gunakan akun usaha Anda.</p>
          </div>

          <label className="block">
            <span className="label">Email</span>
            <input
              className="field"
              type="email"
              autoComplete="username"
              placeholder="Email atau username"
              value={form.email}
              onChange={(e) => set({ ...form, email: e.target.value })}
            />
          </label>

          <div className="block">
            <label className="label" htmlFor="pw">
              Kata sandi
            </label>
            <div className="relative">
              <input
                id="pw"
                className="field pr-12"
                type={show ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Masukkan kata sandi"
                value={form.password}
                onChange={(e) => set({ ...form, password: e.target.value })}
              />
              <button
                type="button"
                onClick={() => setShow(!show)}
                aria-label={show ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                className="absolute right-0 top-0 grid h-full w-11 place-items-center rounded-full text-soft transition hover:bg-sage hover:text-forest"
              >
                {show ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-field bg-coral-soft px-4 py-3 text-sm font-semibold text-[#9E3424]"
            >
              {error}
            </p>
          )}

          <Button type="submit" size="lg" disabled={busy} className="mt-1 w-full">
            {busy ? (
              'Memeriksa…'
            ) : (
              <>
                Masuk <ArrowRight size={18} />
              </>
            )}
          </Button>

        </form>
      </div>
    </div>
  )
}
