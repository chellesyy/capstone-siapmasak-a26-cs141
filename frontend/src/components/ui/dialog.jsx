import * as D from '@radix-ui/react-dialog'
import { X } from 'lucide-react'

/** Bottom sheet on phones, centred modal from 640px. */
export function Modal({ open, onClose, title, description, children }) {
  return (
    <D.Root open={open} onOpenChange={(v) => !v && onClose()}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-40 bg-forest/35 backdrop-blur-sm" />
        <D.Content className="fixed inset-x-0 bottom-0 z-50 max-h-[92dvh] overflow-y-auto rounded-t-hero bg-ivory p-5 shadow-float [animation:pop_.2s_ease-out] sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:w-[28rem] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-hero sm:p-7">
          <div className="mb-5 flex items-start justify-between gap-3">
            <div>
              <D.Title className="text-xl font-extrabold">{title}</D.Title>
              <D.Description className="mt-1 text-sm text-soft">{description}</D.Description>
            </div>
            <D.Close aria-label="Tutup" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white shadow-card"><X size={18} /></D.Close>
          </div>
          {children}
        </D.Content>
      </D.Portal>
    </D.Root>
  )
}
