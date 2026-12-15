import { useState } from 'react'
import { api } from '@/api'
import { sessionStore } from '@/api/client'
import { PageHeader } from '@/components/common'
import { Button } from '@/components/ui/button'

function PasswordField({ value, onChange, label }) {
  const [show, setShow] = useState(false)
  return (
    <label>
      <span className="label">{label}</span>
      <div className="relative">
        <input className="field pr-24" type={show ? 'text' : 'password'} minLength={8} value={value} onChange={onChange} required />
        <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-emerald" onClick={() => setShow((v) => !v)}>
          {show ? 'Sembunyikan' : 'Tampilkan'}
        </button>
      </div>
    </label>
  )
}

function AccountForm({ title, fields, send, done }) {
  const [v, setV] = useState({})
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null)

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setMsg(null)
    try {
      done(await send(v))
      setV({})
      setMsg({ ok: true, text: `${title} berhasil.` })
    } catch (err) {
      setMsg({ text: err.response?.data?.message || err.response?.data?.error || 'Gagal menyimpan.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="card grid content-start gap-3">
      <h2 className="text-lg font-extrabold">{title}</h2>
      {fields.map(([key, label, type]) => (
        <label key={key}>
          <span className="label">{label}</span>
          {type === 'password'
            ? <PasswordField value={v[key] || ''} onChange={(e) => setV({ ...v, [key]: e.target.value })} label="Password" />
            : <input className="field" required type={type} value={v[key] || ''} onChange={(e) => setV({ ...v, [key]: e.target.value })} />}
        </label>
      ))}
      {msg && <p role="status" className={`text-sm font-bold ${msg.ok ? 'text-forest' : 'text-coral'}`}>{msg.text}</p>}
      <Button type="submit" disabled={busy}>{busy ? 'Menyimpan...' : 'Simpan'}</Button>
    </form>
  )
}

export default function Akun() {
  const session = sessionStore.get()
  const [email, setEmail] = useState(session?.user?.email || '')
  const [name, setName] = useState(session?.user?.name || session?.user?.nama || '')
  const [profilePassword, setProfilePassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(null)

  async function saveProfile(e) {
    e.preventDefault()
    setBusy(true)
    setMessage(null)
    try {
      const result = await api.changeProfile({ nama: name, email, current_password: profilePassword })
      const current = sessionStore.get()
      sessionStore.set({
        ...current,
        user: { ...result.user, name: result.user.nama || result.user.name, nama: result.user.nama || result.user.name },
      })
      setProfilePassword('')
      setMessage({ ok: true, text: 'Profil berhasil diperbarui.' })
    } catch (err) {
      setMessage({ text: err.response?.data?.error || err.response?.data?.message || 'Gagal memperbarui profil.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader title="Pengaturan Akun" text="Kelola profil dan kata sandi akun Anda sendiri." />
      <div className="grid gap-4 xl:grid-cols-2">
        <form onSubmit={saveProfile} className="card grid content-start gap-3">
          <h2 className="text-lg font-extrabold">Profil akun</h2>
          <label><span className="label">Nama lengkap</span><input className="field" value={name} onChange={(e) => setName(e.target.value)} required /></label>
          <label><span className="label">Alamat email</span><input className="field" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
          <PasswordField label="Kata sandi saat ini" value={profilePassword} onChange={(e) => setProfilePassword(e.target.value)} />
          {session?.user?.nama_cabang && (
            <p className="rounded-field bg-sage px-4 py-3 text-sm text-soft">Cabang tanggung jawab: <strong className="text-forest">{session.user.nama_cabang}</strong></p>
          )}
          <Button type="submit" disabled={busy}>{busy ? 'Menyimpan...' : 'Simpan profil'}</Button>
        </form>
        <AccountForm
          title="Ubah kata sandi"
          fields={[
            ['oldPassword', 'Kata sandi lama', 'password'],
            ['newPassword', 'Kata sandi baru (min. 8)', 'password'],
            ['confirm', 'Konfirmasi kata sandi baru', 'password'],
          ]}
          send={api.changePassword}
          done={() => setMessage({ ok: true, text: 'Kata sandi berhasil diperbarui.' })}
        />
      </div>
      {message && <p role="status" className={`mt-4 rounded-field px-4 py-3 text-sm font-bold ${message.ok ? 'bg-mint text-forest' : 'bg-coral-soft text-[#9E3424]'}`}>{message.text}</p>}
    </>
  )
}
