import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { X } from 'lucide-react'
import { IconButton } from './Button'
import { cn } from '../../lib/cn'

interface ModalProps {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  size?: 'sm' | 'md'
  children: ReactNode
}

/**
 * Built on native <dialog>, which brings the focus trap, the Escape handler and
 * inert-background semantics without reimplementing them.
 */
export function Modal({ open, onClose, title, description, size = 'md', children }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  if (!open) return null

  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        // Clicks land on the dialog element itself only when they hit the backdrop.
        if (e.target === ref.current) onClose()
      }}
      aria-labelledby="modal-title"
      className={cn(
        'w-[calc(100vw-2rem)] rounded-xl border border-line bg-surface p-0 text-ink',
        'shadow-[var(--shadow-pop)] backdrop:bg-black/40 backdrop:backdrop-blur-[2px]',
        'm-auto open:animate-[fade-in_150ms_ease-out]',
        size === 'sm' ? 'max-w-sm' : 'max-w-lg'
      )}
    >
      <header className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
        <div>
          <h2 id="modal-title" className="text-base font-semibold text-ink">
            {title}
          </h2>
          {description && <p className="mt-0.5 text-xs text-ink-3">{description}</p>}
        </div>
        <IconButton label="Fechar" onClick={onClose}>
          <X className="size-4" />
        </IconButton>
      </header>
      <div className="px-5 py-4">{children}</div>
    </dialog>
  )
}

export function ModalFooter({ children }: { children: ReactNode }) {
  return <footer className="mt-5 flex justify-end gap-2">{children}</footer>
}
