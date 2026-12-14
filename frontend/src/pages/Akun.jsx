import { useState } from 'react'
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
  const [email, setEmail] = useState(sessionStore.get()?.user?.email)
  return (<>
    <PageHeader title="Pengaturan Akun" text={`Email saat ini: ${email}`} />
    <div className="grid gap-4 md:grid-cols-2">
      <AccountForm title="Ubah email" fields={[['email', 'Email baru', 'email'], ['password', 'Kata sandi saat ini', 'password']]} send={api.changeEmail} done={(s) => { sessionStore.set(s); setEmail(s.user.email) }} />
      <AccountForm title="Ubah kata sandi" fields={[['oldPassword', 'Kata sandi lama', 'password'], ['newPassword', 'Kata sandi baru (min. 8)', 'password'], ['confirm', 'Konfirmasi kata sandi baru', 'password']]} send={api.changePassword} done={() => {}} />
    </div>
  </>)
}
