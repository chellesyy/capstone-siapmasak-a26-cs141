import { Modal } from './dialog'
import { Button } from './button'

/** Modal konfirmasi seragam: tombol Batal + tombol aksi (netral atau berbahaya). */
export function ConfirmModal({ open, onClose, title, description, children, confirmLabel, cancelLabel = 'Batal', onConfirm, tone = 'primary', busy = false, busyLabel, error }) {
  return (
    <Modal open={open} onClose={busy ? () => {} : onClose} title={title} description={description}>
      {children}
      {error && <p role="alert" className="mb-4 rounded-field bg-coral-soft px-4 py-3 text-sm font-semibold text-[#9E3424]">{error}</p>}
      <div className="grid grid-cols-2 gap-3">
        <Button variant="soft" disabled={busy} onClick={onClose}>{cancelLabel}</Button>
        <Button variant={tone === 'danger' ? 'danger' : 'primary'} disabled={busy} onClick={onConfirm}>{busy ? busyLabel || 'Memproses…' : confirmLabel}</Button>
      </div>
    </Modal>
  )
}
