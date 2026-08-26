import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { X } from 'lucide-react'
import { IconButton } from './Button'
import { cn } from '../../lib/cn'

type Size = 'sm' | 'md' | 'lg'

const SIZES: Record<Size, string> = {
  sm: 'max-w-sm',
  md: 'max-w-lg',
  lg: 'max-w-3xl',
}

interface ModalProps {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  size?: Size
  /** 'bottom' cola o painel na base da tela — a forma natural no celular. */
  placement?: 'center' | 'bottom'
  children: ReactNode
}

/**
 * Built on native <dialog>, which brings the focus trap, the Escape handler and
 * inert-background semantics without reimplementing them.
 */
export function Modal({
  open,
  onClose,
  title,
  description,
  size = 'md',
  placement = 'center',
  children,
}: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  if (!open) return null

  const bottom = placement === 'bottom'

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
        'border border-line bg-surface p-0 text-ink',
        'shadow-[var(--shadow-pop)] backdrop:bg-black/40 backdrop:backdrop-blur-[2px]',
        bottom
          ? // O max-width do user agent impediria a folha de ocupar a largura toda.
            cn(
              'm-0 mt-auto w-full max-w-none rounded-t-2xl rounded-b-none border-x-0 border-b-0',
              'open:animate-[slide-up_200ms_ease-out]'
            )
          : cn(
              'm-auto w-[calc(100vw-2rem)] rounded-xl open:animate-[fade-in_150ms_ease-out]',
              SIZES[size]
            )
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

      {/* O corpo é quem rola: um cronograma de 48 parcelas não pode empurrar o
          cabeçalho para fora da tela. */}
      <div
        className={cn(
          'max-h-[70vh] overflow-y-auto px-5 py-4',
          bottom && 'pb-[calc(1rem+env(safe-area-inset-bottom))]'
        )}
      >
        {children}
      </div>
    </dialog>
  )
}

export function ModalFooter({ children }: { children: ReactNode }) {
  return <footer className="mt-5 flex justify-end gap-2">{children}</footer>
}
