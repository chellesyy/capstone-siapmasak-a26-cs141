import { useState } from 'react'
import { api } from '@/api'
import { Loadable, PageHeader, useApi } from '@/components/common'
import { Button } from '@/components/ui/button'
import { dateLabel, number, rupiah } from '@/lib/format'

const providerLabels = { gemini: 'Gemini', 'sahabat-ai': 'Sahabat-AI' }
const statuses = {
  belum_diatur: 'Model belum dikonfigurasi.',
  tanpa_kutipan: 'Model tidak menemukan kutipan yang sesuai.',
  tanpa_sumber: 'Pertanyaan ini belum memiliki sumber SOP.',
  gagal: 'Layanan tidak dapat menjawab saat ini.',
}
const errorText = (error, fallback) => error.response?.data?.message || error.response?.data?.error || fallback

export default function Operasional() {
  const weekly = useApi(() => api.weeklySummary(), [])
  const issues = useApi(() => api.issues(), [])
  const [marking, setMarking] = useState('')
  const [issueError, setIssueError] = useState('')
  const [question, setQuestion] = useState('')
  const [comparison, setComparison] = useState(null)
  const [comparing, setComparing] = useState(false)
  const [compareError, setCompareError] = useState('')

  async function markRead(id) {
    setIssueError('')
    setMarking(id)
    try {
      await api.markIssueRead(id)
      issues.reload()
    } catch (error) {
      setIssueError(errorText(error, 'Keluhan belum bisa ditandai.'))
    } finally {
      setMarking('')
    }
  }

  async function compare(event) {
    event.preventDefault()
    setCompareError('')
    setComparison(null)
    setComparing(true)
    try {
      setComparison(await api.compareSop(question))
    } catch (error) {
      setCompareError(errorText(error, 'Perbandingan belum bisa dijalankan.'))
    } finally {
      setComparing(false)
    }
  }

  return (<>
    <PageHeader title="Operasional" text="Lihat ringkasan minggu lalu dan keluhan dari kepala cabang." />
    <div className="grid gap-4 xl:grid-cols-2">
      <section className="card">
        <h2 className="mb-4 text-lg font-extrabold">Ringkasan mingguan</h2>
        <Loadable state={weekly}>{(data) => <>
          <p className="text-sm text-soft">{dateLabel(data.from)} – {dateLabel(data.until)}</p>
          {data.reports ? <>
            <dl className="mt-3 grid grid-cols-2 gap-3">
              {[
                ['Omzet', rupiah(data.revenue)], ['Lauk terbuang', rupiah(data.waste)],
                ['Laporan masuk', number(data.reports)], ['Porsi sisa', number(data.leftover)],
              ].map(([label, value]) => (
                <div key={label} className="rounded-field bg-sage p-3"><dt className="text-xs text-soft">{label}</dt><dd className="font-extrabold text-forest">{value}</dd></div>
              ))}
            </dl>
            {data.text ? <p className="mt-4 text-sm leading-relaxed">{data.text}</p> : <p className="mt-4 text-xs text-soft">Ringkasan ditampilkan dalam bentuk angka.</p>}
          </> : <p className="mt-3 text-sm text-soft">Belum ada laporan final dalam periode ini.</p>}
        </>}</Loadable>
      </section>
      <section className="card">
        <h2 className="mb-4 text-lg font-extrabold">Keluhan cabang</h2>
        {issueError && <p role="alert" className="mb-3 text-sm text-coral">{issueError}</p>}
        <Loadable state={issues}>{(items) => items.length ? <ul className="grid gap-3">{items.map((item) => (
          <li key={item.id} className="rounded-field bg-sage p-3">
            <p className="text-sm font-extrabold">{item.branch} <span className="font-normal text-soft">· {dateLabel(item.createdAt.slice(0, 10))}</span></p>
            <p className="mt-1 whitespace-pre-wrap break-words text-sm">{item.text}</p>
            {!item.readAt && <Button variant="soft" className="mt-2" onClick={() => markRead(item.id)} disabled={!!marking}>{marking === item.id ? 'Menyimpan…' : 'Tandai dibaca'}</Button>}
          </li>
        ))}</ul> : <p className="text-sm text-soft">Belum ada keluhan dari cabang.</p>}</Loadable>
      </section>
      <details className="card xl:col-span-2">
        <summary className="cursor-pointer font-extrabold">Bandingkan model SOP</summary>
        <form onSubmit={compare} className="mt-4 flex flex-wrap items-end gap-3">
          <label className="min-w-56 flex-1"><span className="label">Pertanyaan SOP</span><input className="field" value={question} onChange={(event) => setQuestion(event.target.value)} minLength={3} maxLength={600} required /></label>
          <Button type="submit" disabled={comparing || question.trim().length < 3}>{comparing ? 'Membandingkan…' : 'Bandingkan'}</Button>
        </form>
        {compareError && <p role="alert" className="mt-3 text-sm text-coral">{compareError}</p>}
        {comparison && <ul className="mt-4 grid gap-3 sm:grid-cols-2">{Object.entries(comparison.results).map(([provider, answer]) => (
          <li key={provider} className="rounded-field bg-sage p-3"><h3 className="font-bold">{providerLabels[provider]}</h3><p className="mt-1 text-sm">{answer.text || statuses[answer.status]}</p></li>
        ))}</ul>}
      </details>
    </div>
  </>)
}
