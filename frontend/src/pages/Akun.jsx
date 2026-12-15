import { useEffect, useState } from 'react'
import { KeyRound, Pencil, Power, UserPlus } from 'lucide-react'
import { api } from '@/api'
import { sessionStore } from '@/api/client'
import { Badge, PageHeader } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/dialog'

function PasswordField({ value, onChange, label = 'Password', required = true }) {
  const [show, setShow] = useState(false)
  return (
    <label>
      <span className="label">{label}</span>
      <div className="relative">
        <input
          className="field pr-24"
          type={show ? 'text' : 'password'}
          minLength={8}
          value={value}
          onChange={onChange}
          required={required}
        />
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
      setMsg({ text: err.response?.data?.message || err.response?.data?.error || 'Gagal menyimpan. Coba lagi.' })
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
            ? <PasswordField value={v[key] || ''} onChange={(e) => setV({ ...v, [key]: e.target.value })} />
            : <input className="field" required type={type} value={v[key] || ''} onChange={(e) => setV({ ...v, [key]: e.target.value })} />}
        </label>
      ))}
      {msg && <p role="status" className={`text-sm font-bold ${msg.ok ? 'text-forest' : 'text-coral'}`}>{msg.text}</p>}
      <Button type="submit" disabled={busy}>{busy ? 'Menyimpan...' : 'Simpan'}</Button>
    </form>
  )
}

function formatCreated(value) {
  if (!value) return '-'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }).format(date)
}

function normalizeBranchId(value) {
  return /^\d+$/.test(String(value)) ? Number(value) : value
}

export default function Akun() {
  const session = sessionStore.get()
  const owner = session?.user?.role === 'pemilik'
  const [email, setEmail] = useState(session?.user?.email || '')
  const [name, setName] = useState(session?.user?.name || session?.user?.nama || '')
  const [accounts, setAccounts] = useState([])
  const [branches, setBranches] = useState([])
  const [accountForm, setAccountForm] = useState({ nama: '', email: '', password: '', cabang_id: '' })
  const [profilePassword, setProfilePassword] = useState('')
  const [editing, setEditing] = useState(null)
  const [resetting, setResetting] = useState(null)
  const [newPassword, setNewPassword] = useState('')
  const [showCreate, setShowCreate] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(null)

  async function reloadAccountData() {
    if (!owner) return
    const [accountRows, branchRows] = await Promise.all([api.accounts(), api.list('branches')])
    setAccounts(accountRows)
    setBranches(branchRows.filter((b) => b.active !== false))
  }

  useEffect(() => {
    if (!owner) return
    reloadAccountData().catch(() => setMessage({ text: 'Gagal memuat data akun kepala cabang.' }))
  }, [owner])

  async function saveProfile(e) {
    e.preventDefault()
    setBusy(true)
    setMessage(null)
    try {
      const result = await api.changeProfile({ nama: name, email, current_password: profilePassword })
      const next = { ...sessionStore.get(), user: { ...result.user, name: result.user.nama || result.user.name } }
      sessionStore.set(next)
      setProfilePassword('')
      setMessage({ ok: true, text: 'Profil berhasil diperbarui.' })
    } catch (err) {
      setMessage({ text: err.response?.data?.error || err.response?.data?.message || 'Gagal memperbarui profil.' })
    } finally {
      setBusy(false)
    }
  }

  async function createAccount(e) {
    e.preventDefault()
    setBusy(true)
    setMessage(null)
    try {
      await api.createAccount({ ...accountForm, cabang_id: normalizeBranchId(accountForm.cabang_id) })
      await reloadAccountData()
      setAccountForm({ nama: '', email: '', password: '', cabang_id: '' })
      setShowCreate(false)
      setMessage({ ok: true, text: 'Akun kepala cabang berhasil dibuat.' })
    } catch (err) {
      setMessage({ text: err.response?.data?.error || err.response?.data?.message || 'Gagal membuat akun.' })
    } finally {
      setBusy(false)
    }
  }

  async function saveAccountEdit(e) {
    e.preventDefault()
    setBusy(true)
    setMessage(null)
    try {
      await api.updateAccount(editing.id, {
        nama: editing.nama.trim(),
        email: editing.email.trim(),
        cabang_id: normalizeBranchId(editing.cabang_id),
      })
      await reloadAccountData()
      setEditing(null)
      setMessage({ ok: true, text: 'Akun kepala cabang berhasil diperbarui.' })
    } catch (err) {
      setMessage({ text: err.response?.data?.error || err.response?.data?.message || 'Gagal memperbarui akun.' })
    } finally {
      setBusy(false)
    }
  }

  async function resetAccountPassword(e) {
    e.preventDefault()
    if (newPassword.length < 8) {
      setMessage({ text: 'Password baru minimal 8 karakter.' })
      return
    }
    setBusy(true)
    setMessage(null)
    try {
      await api.resetAccountPassword(resetting.id, newPassword)
      setResetting(null)
      setNewPassword('')
      setMessage({ ok: true, text: 'Password akun kepala cabang berhasil direset.' })
    } catch (err) {
      setMessage({ text: err.response?.data?.error || err.response?.data?.message || 'Gagal mereset password.' })
    } finally {
      setBusy(false)
    }
  }

  async function toggleAccount(account) {
    setBusy(true)
    setMessage(null)
    try {
      await api.setAccountStatus(account.id, !account.aktif)
      await reloadAccountData()
      setMessage({ ok: true, text: `Akun ${account.nama} berhasil ${account.aktif ? 'dinonaktifkan' : 'diaktifkan'}.` })
    } catch (err) {
      setMessage({ text: err.response?.data?.error || err.response?.data?.message || 'Gagal mengubah status akun.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Pengaturan Akun"
        text={owner ? 'Kelola profil pemilik dan seluruh akun kepala cabang.' : 'Kelola profil dan kata sandi akun cabang Anda.'}
      />

      <div className="grid gap-4 xl:grid-cols-2">
        <form onSubmit={saveProfile} className="card grid content-start gap-3">
          <h2 className="text-lg font-extrabold">Profil akun</h2>
          <label>
            <span className="label">Nama lengkap</span>
            <input className="field" value={name} onChange={(e) => setName(e.target.value)} required />
          </label>
          <label>
            <span className="label">Alamat email</span>
            <input className="field" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </label>
          <PasswordField label="Kata sandi saat ini" value={profilePassword} onChange={(e) => setProfilePassword(e.target.value)} />
          {!owner && session?.user?.nama_cabang && (
            <p className="rounded-field bg-sage px-4 py-3 text-sm text-soft">
              Cabang tanggung jawab: <strong className="text-forest">{session.user.nama_cabang}</strong>
            </p>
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

      {message && (
        <p role="status" className={`mt-4 rounded-field px-4 py-3 text-sm font-bold ${message.ok ? 'bg-mint text-forest' : 'bg-coral-soft text-[#9E3424]'}`}>
          {message.text}
        </p>
      )}

      {owner && (
        <section className="mt-8">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold">Manajemen Akun Kepala Cabang</h2>
              <p className="mt-1 text-sm text-soft">{accounts.length} akun terdaftar</p>
            </div>
            <Button onClick={() => setShowCreate(true)}><UserPlus size={18} />Tambah Akun Kepala Cabang</Button>
          </div>

          {accounts.length === 0 ? (
            <div className="card py-10 text-center">
              <p className="font-extrabold">Belum ada akun kepala cabang</p>
              <p className="mt-1 text-sm text-soft">Tambahkan akun pertama untuk cabang yang tersedia.</p>
            </div>
          ) : (
            <div className="grid gap-3">
              {accounts.map((account) => (
                <article key={account.id} className="card grid gap-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-extrabold">{account.nama}</h3>
                      <Badge tone={account.aktif ? 'good' : 'off'}>{account.aktif ? 'Aktif' : 'Nonaktif'}</Badge>
                    </div>
                    <dl className="mt-2 grid gap-1 text-sm text-soft sm:grid-cols-3">
                      <div><dt className="sr-only">Email</dt><dd className="break-all">{account.email}</dd></div>
                      <div><dt className="sr-only">Cabang</dt><dd>{account.nama_cabang || 'Belum ditempatkan'}</dd></div>
                      <div><dt className="sr-only">Tanggal dibuat</dt><dd>Dibuat {formatCreated(account.dibuat_pada)}</dd></div>
                    </dl>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="soft" onClick={() => setEditing({
                      id: account.id,
                      nama: account.nama,
                      email: account.email,
                      cabang_id: account.cabang_id,
                    })}><Pencil size={16} />Edit</Button>
                    <Button variant="soft" onClick={() => { setResetting(account); setNewPassword('') }}><KeyRound size={16} />Reset password</Button>
                    <Button variant="soft" disabled={busy} onClick={() => toggleAccount(account)}><Power size={16} />{account.aktif ? 'Nonaktifkan' : 'Aktifkan'}</Button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      <Modal open={showCreate} onClose={() => setShowCreate(false)} title="Tambah Akun Kepala Cabang" description="Akun baru akan diberi role Kepala Cabang dan terhubung ke satu cabang.">
        <form onSubmit={createAccount} className="grid gap-3">
          <label><span className="label">Nama lengkap</span><input className="field" value={accountForm.nama} onChange={(e) => setAccountForm({ ...accountForm, nama: e.target.value })} required /></label>
          <label><span className="label">Email</span><input className="field" type="email" value={accountForm.email} onChange={(e) => setAccountForm({ ...accountForm, email: e.target.value })} required /></label>
          <PasswordField label="Password awal" value={accountForm.password} onChange={(e) => setAccountForm({ ...accountForm, password: e.target.value })} />
          <label>
            <span className="label">Cabang tanggung jawab</span>
            <select className="field" value={accountForm.cabang_id} onChange={(e) => setAccountForm({ ...accountForm, cabang_id: e.target.value })} required>
              <option value="">Pilih cabang</option>
              {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.nama || branch.name}</option>)}
            </select>
          </label>
          <Button type="submit" disabled={busy}>{busy ? 'Menyimpan...' : 'Tambah Akun Kepala Cabang'}</Button>
        </form>
      </Modal>

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title="Edit Akun Kepala Cabang" description="Perbarui identitas dan penempatan cabang akun.">
        {editing && (
          <form onSubmit={saveAccountEdit} className="grid gap-3">
            <label><span className="label">Nama lengkap</span><input className="field" value={editing.nama} onChange={(e) => setEditing({ ...editing, nama: e.target.value })} required /></label>
            <label><span className="label">Email</span><input className="field" type="email" value={editing.email} onChange={(e) => setEditing({ ...editing, email: e.target.value })} required /></label>
            <label>
              <span className="label">Cabang tanggung jawab</span>
              <select className="field" value={editing.cabang_id || ''} onChange={(e) => setEditing({ ...editing, cabang_id: e.target.value })} required>
                <option value="">Pilih cabang</option>
                {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.nama || branch.name}</option>)}
              </select>
            </label>
            <div className="flex gap-2"><Button type="submit" disabled={busy}>{busy ? 'Menyimpan...' : 'Simpan perubahan'}</Button><Button type="button" variant="soft" onClick={() => setEditing(null)}>Batal</Button></div>
          </form>
        )}
      </Modal>

      <Modal open={Boolean(resetting)} onClose={() => setResetting(null)} title="Reset Password" description={resetting ? `Tetapkan password baru untuk ${resetting.nama}.` : ''}>
        {resetting && (
          <form onSubmit={resetAccountPassword} className="grid gap-3">
            <PasswordField label="Password baru" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
            <Button type="submit" disabled={busy}>{busy ? 'Menyimpan...' : 'Reset password'}</Button>
          </form>
        )}
      </Modal>
    </>
  )
}
