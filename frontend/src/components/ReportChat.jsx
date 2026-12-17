import { useEffect, useRef, useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { ArrowUpRight, CalendarDays, ChartNoAxesColumn, ChevronDown, CookingPot, FileText, Loader2, LockKeyhole, MessageCircle, Send, Store, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import BrandMark from '@/components/BrandMark'
import { api } from '@/api'
import { browserHistoryScope } from '@/api/client'
import { Button } from '@/components/ui/button'
import { accountStorageKey, readHistory, writeHistory } from '@/lib/browserHistory'
import { dateLabel, isoDate } from '@/lib/format'
import { cn } from '@/lib/utils'

const suggestions = [
  { icon: ChartNoAxesColumn, question: 'Berapa omzet hari ini?' },
  { icon: CookingPot, question: 'Berapa sisa rendang kemarin?' },
  { icon: FileText, question: 'Apa isi laporan harian menurut SOP?' },
]
const sourceNames = {
  'contoh_sop.md': 'SOP contoh tim',
  'sop_cara_lapor.md': 'SOP Cara Membuat Laporan Harian',
  'sop_kiriman_induk.md': 'SOP Kiriman dari Induk',
  'sop_konfirmasi_laporan.md': 'SOP Konfirmasi Laporan',
  'sop_masalah_operasional.md': 'SOP Masalah Operasional',
  'sop_menu_dijual_besok.md': 'SOP Menu yang Boleh Dijual Besok',
  'sop_penyimpanan.md': 'SOP Penyimpanan Lauk',
}
const timeLabel = new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hour12: false })
const sourceTitle = (source) => sourceNames[source] || source

function ChatSelect({ icon: Icon, label, children, ...props }) {
  return <label className="min-w-0">
    <span className="mb-1 block text-[11px] font-bold text-soft">{label}</span>
    <span className="relative block">
      <Icon size={15} aria-hidden="true" className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-emerald" />
      <select className="h-10 w-full appearance-none truncate rounded-xl border border-forest/10 bg-[#f7faf7] pl-8 pr-7 text-xs font-bold text-ink outline-none focus:border-emerald focus:ring-2 focus:ring-emerald/15 disabled:opacity-60" {...props}>{children}</select>
      <ChevronDown size={14} aria-hidden="true" className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-soft" />
    </span>
  </label>
}

export default function ReportChat({ user }) {
  const key = accountStorageKey('chat', user, browserHistoryScope)
  const [history, setHistory] = useState(() => readHistory(key))
  const [open, setOpen] = useState(false)
  const [selected, setSelected] = useState('')
  const [pending, setPending] = useState('')
  const [storageAvailable, setStorageAvailable] = useState(true)
  const [branches, setBranches] = useState([])
  const end = useRef(null)
  const today = isoDate()
  const day = selected || today
  const branchesAllowed = user?.role === 'pemilik'
  const branch = branchesAllowed ? history.branch || branches[0]?.id : user?.cabang_id
  const messages = history.days?.[day] || []
  const input = history.input || ''
  const dateOptions = [...new Set([today, ...Object.keys(history.days || {})])].sort().reverse()

  useEffect(() => {
    setStorageAvailable(writeHistory(key, history))
  }, [key, history])

  useEffect(() => {
    if (!open || !branchesAllowed) return
    let active = true
    api.list('branches').then(
      (items) => active && setBranches(items.filter((item) => item.active)),
      () => active && setBranches([]),
    )
    return () => { active = false }
  }, [open, branchesAllowed])

  useEffect(() => {
    if (open) end.current?.scrollIntoView({ block: 'end' })
  }, [open, day, messages.length, pending])

  function updateMessage(date, id, patch) {
    setHistory((current) => ({
      ...current,
      days: {
        ...current.days,
        [date]: (current.days?.[date] || []).map((entry) => entry.id === id ? { ...entry, ...patch } : entry),
      },
    }))
  }

  async function answer(date, entry) {
    setPending(entry.id)
    updateMessage(date, entry.id, { error: '' })
    try {
      const reply = await api.chat(entry.question, entry.branch, entry.id)
      updateMessage(date, entry.id, {
        answer: reply.jawaban || 'Masukkan laporan di halaman Tempel Laporan.',
        sources: Array.isArray(reply.sumber) ? reply.sumber.filter((source) => typeof source === 'string') : [],
        reportLink: reply.aksi === 'laporan',
        draftSop: reply.sopDraf === true,
      })
    } catch (err) {
      updateMessage(date, entry.id, { error: err.response?.data?.message || err.response?.data?.error || 'Chat belum bisa menjawab. Coba lagi.' })
    } finally {
      setPending('')
    }
  }

  function send(value) {
    const question = value.trim()
    if (pending || question.length < 2 || question.length > 1500 || day !== today) return
    const entry = {
      id: crypto.randomUUID(), question, branch, time: timeLabel.format(new Date()),
      branchName: branches.find((item) => String(item.id) === String(branch))?.name,
    }
    setHistory((current) => ({
      ...current,
      input: '',
      days: { ...current.days, [today]: [...(current.days?.[today] || []), entry] },
    }))
    void answer(today, entry)
  }

  function handleInputKey(event) {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return
    event.preventDefault()
    send(input)
  }

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <button type="button" aria-label="Buka Chat SiapMasak" className="fixed bottom-5 right-5 z-30 flex h-14 min-w-14 items-center justify-center gap-2.5 rounded-full bg-forest px-4 text-sm font-extrabold text-white shadow-float transition hover:-translate-y-0.5 hover:bg-emerald focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-forest sm:bottom-7 sm:right-7 sm:px-5">
          <MessageCircle size={22} aria-hidden="true" />
          <span aria-hidden="true" className="hidden sm:inline">Chat SiapMasak</span>
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-ink/25 sm:bg-transparent" />
        <Dialog.Content className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-50 flex h-[min(40rem,calc(100dvh-1.5rem))] flex-col overflow-hidden rounded-hero border border-forest/10 bg-[#f5f8f5] shadow-float focus:outline-none sm:inset-x-auto sm:bottom-6 sm:right-6 sm:w-[27rem]">
          <header className="flex shrink-0 items-center gap-3 bg-gradient-to-br from-forest to-[#24634f] px-5 py-4 text-white">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-white/20 bg-white/10"><BrandMark className="!size-8" /></span>
            <div className="min-w-0 flex-1">
              <Dialog.Title className="font-extrabold tracking-tight">Chat SiapMasak</Dialog.Title>
              <Dialog.Description className="mt-0.5 text-xs leading-4 text-mint">Tanya laporan cabang dan SOP.</Dialog.Description>
            </div>
            <Dialog.Close aria-label="Tutup chat" className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-white/90 transition hover:bg-white/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"><X size={19} /></Dialog.Close>
          </header>

          <div className={cn('grid shrink-0 gap-2.5 border-b border-forest/10 bg-white px-4 py-3 sm:px-5', branches.length > 0 && 'grid-cols-2')}>
            <ChatSelect icon={CalendarDays} label="Riwayat chat" value={day} onChange={(event) => setSelected(event.target.value === today ? '' : event.target.value)}>
              {dateOptions.map((date) => <option key={date} value={date}>{date === today ? 'Hari ini' : dateLabel(date, { day: 'numeric', month: 'short', year: 'numeric' })}</option>)}
            </ChatSelect>
            {branches.length > 0 && (
              <ChatSelect icon={Store} label="Cabang" value={branch} disabled={day !== today || !!pending} onChange={(event) => setHistory((current) => ({ ...current, branch: event.target.value }))}>
                {branches.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </ChatSelect>
            )}
          </div>

          <div role="log" aria-label="Percakapan" aria-live="polite" className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-4 py-5 sm:px-5">
            {messages.length === 0 && (
              <div className="mx-auto rounded-card border border-forest/10 bg-white p-4 sm:p-5">
                <span className="mb-3 grid h-10 w-10 place-items-center rounded-2xl bg-mint text-forest"><MessageCircle size={19} aria-hidden="true" /></span>
                <p className="text-sm font-extrabold text-forest">Apa yang ingin kamu cek?</p>
                <div className="mt-3 grid gap-2">
                  {suggestions.map(({ icon: Icon, question }) => (
                    <button key={question} type="button" className="group flex items-center gap-2.5 rounded-xl border border-forest/10 px-3 py-2.5 text-left text-xs font-bold text-forest transition hover:border-emerald/35 hover:bg-mint/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald disabled:opacity-50" disabled={day !== today || !!pending} onClick={() => send(question)}>
                      <Icon size={16} aria-hidden="true" className="shrink-0 text-emerald" />
                      <span className="flex-1 leading-5">{question}</span>
                      <ArrowUpRight size={15} aria-hidden="true" className="shrink-0 text-soft transition group-hover:text-emerald" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((entry) => (
              <div key={entry.id} className="space-y-3">
                <div className="flex flex-col items-end gap-1">
                  {(entry.branchName || entry.time) && (
                    <div className="flex items-center gap-2 px-1 text-[11px] font-semibold text-soft">
                      {entry.branchName && <span>{entry.branchName}</span>}
                      {entry.time && <time>{entry.time}</time>}
                    </div>
                  )}
                  <p className="w-fit max-w-[86%] whitespace-pre-wrap break-words rounded-[1.25rem] rounded-br-md bg-forest px-3.5 py-3 text-sm leading-relaxed text-white shadow-sm">{entry.question}</p>
                </div>

                <div className="flex items-end gap-2.5">
                  <span className="mb-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-mint text-forest"><BrandMark className="!size-5" /></span>
                  <div className={cn('max-w-[calc(100%-2.375rem)] rounded-[1.25rem] rounded-bl-md border px-3.5 py-3 text-sm leading-relaxed shadow-sm', entry.error ? 'border-coral/20 bg-coral-soft/40' : 'border-forest/10 bg-white')}>
                    {entry.answer ? <>
                      <p className="whitespace-pre-wrap break-words">{entry.answer}</p>
                      {entry.sources?.length > 0 && (
                        <div className="mt-2.5 space-y-2 border-t border-forest/10 pt-2.5">
                          {entry.draftSop && <p className="rounded-lg bg-butter/70 px-2 py-1.5 text-xs font-bold text-amber">SOP draf. Perlu konfirmasi pemilik.</p>}
                          {entry.sources.map((source) => (
                            <span key={source} title={source} className="flex items-start gap-1.5 text-xs font-semibold text-soft">
                              <FileText size={14} aria-hidden="true" className="mt-0.5 shrink-0" />{sourceTitle(source)}
                            </span>
                          ))}
                        </div>
                      )}
                      {entry.reportLink && <Link to="/tempel" onClick={() => setOpen(false)} className="mt-2 inline-flex items-center gap-1 text-xs font-extrabold text-forest underline underline-offset-2">Buka Tempel Laporan <ArrowUpRight size={13} aria-hidden="true" /></Link>}
                    </> : pending === entry.id ? (
                      <p className="flex items-center gap-2 text-soft"><Loader2 size={16} className="animate-spin" aria-hidden="true" />Menyiapkan jawaban…</p>
                    ) : <>
                      <p>{entry.error || 'Pesan ini belum memperoleh jawaban.'}</p>
                      <Button size="sm" variant="soft" className="mt-2" disabled={!!pending} onClick={() => answer(day, entry)}>Coba lagi</Button>
                    </>}
                  </div>
                </div>
              </div>
            ))}
            <div ref={end} />
          </div>

          <footer className="shrink-0 border-t border-forest/10 bg-white px-4 pb-3 pt-3 sm:px-5">
            {day === today ? (
              <form onSubmit={(event) => { event.preventDefault(); send(input) }}>
                {!branchesAllowed && <button type="button" className="mb-2 min-h-8 text-xs font-bold text-forest underline underline-offset-2" disabled={!!pending} onClick={() => setHistory((current) => ({ ...current, input: /^Lapor masalah:/i.test(current.input || '') ? current.input : `Lapor masalah: ${current.input || ''}` }))}>Lapor masalah ke pemilik</button>}
                <label className="sr-only" htmlFor="chat-question">Tulis pertanyaan</label>
                <div className="flex items-end gap-2 rounded-[1.25rem] border border-forest/15 bg-[#f7faf7] p-1.5 transition focus-within:border-emerald/70 focus-within:ring-2 focus-within:ring-emerald/15">
                  <textarea id="chat-question" className="max-h-28 min-h-10 min-w-0 flex-1 resize-none bg-transparent px-2.5 py-2 text-sm leading-5 text-ink outline-none placeholder:text-soft" rows={2} maxLength={1500} placeholder="Tulis pertanyaan…" value={input} onChange={(event) => setHistory((current) => ({ ...current, input: event.target.value }))} onKeyDown={handleInputKey} />
                  <button type="submit" aria-label="Kirim pertanyaan" className="grid h-10 w-10 shrink-0 place-items-center rounded-[0.85rem] bg-forest text-white transition enabled:hover:bg-emerald focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest disabled:bg-sage disabled:text-soft" disabled={!!pending || input.trim().length < 2}><Send size={17} aria-hidden="true" /></button>
                </div>
              </form>
            ) : <Button variant="soft" className="w-full" onClick={() => setSelected('')}>Kembali ke chat hari ini</Button>}
            <p className={cn('mt-2 flex items-center gap-1.5 text-[11px] leading-4', storageAvailable ? 'text-soft' : 'text-coral')}>
              <LockKeyhole size={12} aria-hidden="true" />{storageAvailable ? 'Riwayat tersimpan di browser ini.' : 'Penyimpanan browser tidak tersedia.'}
            </p>
          </footer>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

