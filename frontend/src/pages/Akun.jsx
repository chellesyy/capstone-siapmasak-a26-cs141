import { useEffect, useState } from 'react'
import { api } from '@/api'
import { sessionStore } from '@/api/client'
import { PageHeader } from '@/components/common'
import { Button } from '@/components/ui/button'

function AccountForm({ title, fields, send, done }) {
  const [v, setV] = useState({}), [show, setShow] = useState(false), [busy, setBusy] = useState(false), [msg, setMsg] = useState(null)
  async function submit(e) {
    e.preventDefault()
    setBusy(true); setMsg(null)
    try { done(await send(v)); setV({}); setMsg({ ok: true, text: `${title} berhasil.` }) }
    catch (err) { setMsg({ text: err.response?.data?.message || 'Gagal menyimpan. Coba lagi.' }) }
    setBusy(false)
  }
  return (<form onSubmit={submit} className="card grid content-start gap-3">
    <h2 className="text-lg font-extrabold">{title}</h2>
    {fields.map(([key, label, type]) => <label key={key}><span className="label">{label}</span>
      <input className="field" required type={type === 'password' && show ? 'text' : type} value={v[key] || ''} onChange={(e) => setV({ ...v, [key]: e.target.value })} /></label>)}
    <label className="flex gap-2 text-sm"><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} />Tampilkan kata sandi</label>
    {msg && <p role="status" className={`text-sm font-bold ${msg.ok ? 'text-forest' : 'text-coral'}`}>{msg.text}</p>}
    <Button type="submit" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan'}</Button>
  </form>)
}

export default function Akun() {
  const session = sessionStore.get()
  const [email, setEmail] = useState(session?.user?.email)
  const [name, setName] = useState(session?.user?.name || session?.user?.nama || '')
  const [accounts, setAccounts] = useState([])
  const [branches, setBranches] = useState([])
  const [accountForm, setAccountForm] = useState({ nama: '', email: '', password: '', cabang_id: '' })
  const [profilePassword, setProfilePassword] = useState('')
  const [editing, setEditing] = useState(null)
  const [resetting, setResetting] = useState(null)
  const [newPassword, setNewPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(null)
  const owner = session?.user?.role === 'pemilik'

  useEffect(() => {
    if (!owner) return
    Promise.all([api.accounts(), api.list('cabang')]).then(([a, b]) => { setAccounts(a); setBranches(b) }).catch(() => setMessage({ text: 'Gagal memuat data akun.' }))
  }, [owner])

  async function createAccount(e) {
    e.preventDefault(); setBusy(true); setMessage(null)
    try {
      await api.createAccount({ ...accountForm, cabang_id: Number(accountForm.cabang_id) })
      setAccountForm({ nama: '', email: '', password: '', cabang_id: '' })
      setAccounts(await api.accounts())
      setMessage({ ok: true, text: 'Akun kepala cabang berhasil dibuat.' })
    } catch (err) { setMessage({ text: err.response?.data?.error || 'Gagal membuat akun.' }) }
    setBusy(false)
  }

  async function saveProfile(e) {
    e.preventDefault(); setBusy(true); setMessage(null)
    try {
      const result = await api.changeProfile({ nama: name, email, current_password: profilePassword })
      const next = { ...sessionStore.get(), user: result.user }
      sessionStore.set(next); setEmail(result.user.email); setProfilePassword('')
      setMessage({ ok: true, text: 'Profil berhasil diperbarui.' })
    } catch (err) { setMessage({ text: err.response?.data?.error || 'Gagal memperbarui profil.' }) }
    setBusy(false)
  }

  async function toggleAccount(account) {
    try {
      await api.setAccountStatus(account.id, !account.aktif)
      setAccounts(await api.accounts())
    } catch (err) { setMessage({ text: err.response?.data?.error || 'Gagal mengubah status akun.' }) }
  }

  async function saveAccountEdit(e) {
    e.preventDefault()
    try {
      await api.updateAccount(editing.id, { nama: editing.nama.trim(), email: editing.email.trim(), cabang_id: Number(editing.cabang_id) })
      setAccounts(await api.accounts())
      setEditing(null)
      setMessage({ ok: true, text: 'Akun berhasil diperbarui.' })
    } catch (err) { setMessage({ text: err.response?.data?.error || 'Gagal memperbarui akun.' }) }
  }

  async function resetAccountPassword(e) {
    e.preventDefault()
    if (newPassword.length < 8) return setMessage({ text: 'Password baru minimal 8 karakter.' })
    try {
      await api.resetAccountPassword(resetting.id, newPassword)
      setResetting(null); setNewPassword('')
      setMessage({ ok: true, text: 'Password akun berhasil direset.' })
    } catch (err) { setMessage({ text: err.response?.data?.error || 'Gagal mereset password.' }) }
  }

  return (<>
    <PageHeader title="Pengaturan Akun" text={`Email saat ini: ${email || '-'}`} />
    <form onSubmit={saveProfile} className="card mb-4 grid gap-3 md:grid-cols-3 md:items-end">
      <label><span className="label">Nama lengkap</span><input className="field" value={name} onChange={(e) => setName(e.target.value)} required /></label>
      <label><span className="label">Email</span><input className="field" type="email" value={email || ''} onChange={(e) => setEmail(e.target.value)} required /></label>
      <label><span className="label">Kata sandi saat ini</span><input className="field" type="password" value={profilePassword} onChange={(e) => setProfilePassword(e.target.value)} required /></label>
      <Button type="submit" disabled={busy} className="md:col-span-3">{busy ? 'Menyimpan…' : 'Simpan profil'}</Button>
    </form>
    <div className="grid gap-4 md:grid-cols-2">
      <AccountForm title="Ubah kata sandi" fields={[['oldPassword', 'Kata sandi lama', 'password'], ['newPassword', 'Kata sandi baru (min. 8)', 'password'], ['confirm', 'Konfirmasi kata sandi baru', 'password']]} send={api.changePassword} done={() => {}} />
    </div>
    {message && <p role="status" className={`mt-4 text-sm font-bold ${message.ok ? 'text-forest' : 'text-coral'}`}>{message.text}</p>}
    {owner && <section className="mt-8">
      <h2 className="text-lg font-extrabold">Manajemen Akun Kepala Cabang</h2>
      <form onSubmit={createAccount} className="card mt-3 grid gap-3 md:grid-cols-2">
        <label><span className="label">Nama lengkap</span><input className="field" value={accountForm.nama} onChange={(e) => setAccountForm({ ...accountForm, nama: e.target.value })} required /></label>
        <label><span className="label">Email</span><input className="field" type="email" value={accountForm.email} onChange={(e) => setAccountForm({ ...accountForm, email: e.target.value })} required /></label>
        <label><span className="label">Password awal</span><input className="field" type="password" minLength={8} value={accountForm.password} onChange={(e) => setAccountForm({ ...accountForm, password: e.target.value })} required /></label>
        <label><span className="label">Cabang</span><select className="field" value={accountForm.cabang_id} onChange={(e) => setAccountForm({ ...accountForm, cabang_id: e.target.value })} required><option value="">Pilih cabang</option>{branches.map((b) => <option key={b.id} value={b.id}>{b.nama || b.name}</option>)}</select></label>
        <Button type="submit" disabled={busy} className="md:col-span-2">{busy ? 'Menyimpan…' : 'Tambah Akun Kepala Cabang'}</Button>
      </form>
      <div className="mt-4 grid gap-3">{accounts.map((a) => <article key={a.id} className="card">
        {editing?.id === a.id ? <form onSubmit={saveAccountEdit} className="grid gap-3 md:grid-cols-3 md:items-end">
          <label><span className="label">Nama lengkap</span><input className="field" value={editing.nama} onChange={(e) => setEditing({ ...editing, nama: e.target.value })} required /></label>
          <label><span className="label">Email</span><input className="field" type="email" value={editing.email} onChange={(e) => setEditing({ ...editing, email: e.target.value })} required /></label>
          <label><span className="label">Cabang</span><select className="field" value={editing.cabang_id || ''} onChange={(e) => setEditing({ ...editing, cabang_id: e.target.value })} required><option value="">Pilih cabang</option>{branches.map((b) => <option key={b.id} value={b.id}>{b.nama || b.name}</option>)}</select></label>
          <div className="flex gap-2 md:col-span-3"><Button type="submit">Simpan perubahan</Button><Button type="button" variant="soft" onClick={() => setEditing(null)}>Batal</Button></div>
        </form> : <div className="flex flex-wrap items-center justify-between gap-3">
          <div><p className="font-extrabold">{a.nama}</p><p className="text-xs text-soft">{a.email} · {a.nama_cabang || 'Belum ditempatkan'} · {a.aktif ? 'Aktif' : 'Nonaktif'}</p></div>
          <div className="flex flex-wrap gap-2">
            <Button variant="soft" onClick={() => setEditing({ id: a.id, nama: a.nama, email: a.email, cabang_id: a.cabang_id })}>Edit</Button>
            <Button variant="soft" onClick={() => { setResetting(resetting?.id === a.id ? null : a); setNewPassword('') }}>Reset password</Button>
            <Button variant="soft" onClick={() => toggleAccount(a)}>{a.aktif ? 'Nonaktifkan' : 'Aktifkan'}</Button>
          </div>
        </div>}
        {resetting?.id === a.id && <form onSubmit={resetAccountPassword} className="mt-4 grid gap-3 rounded-field bg-sage p-4 sm:grid-cols-[1fr_auto] sm:items-end">
          <label><span className="label">Password baru untuk {a.nama}</span><input className="field" type="password" minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required /></label>
          <Button type="submit">Reset password</Button>
        </form>}
      </article>)}</div>
    </section>}
  </>)
}
