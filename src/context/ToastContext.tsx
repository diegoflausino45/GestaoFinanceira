import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { AlertTriangle, Check, Info, X } from 'lucide-react'
import { cn } from '../lib/cn'

type ToastTone = 'success' | 'error' | 'info'

interface Toast {
  id: number
  tone: ToastTone
  message: string
}

interface ToastContextValue {
  toast: (message: string, tone?: ToastTone) => void
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined)

const TONE_STYLES: Record<ToastTone, { icon: typeof Check; className: string }> = {
  success: { icon: Check, className: 'text-income-ink' },
  error: { icon: AlertTriangle, className: 'text-crit' },
  info: { icon: Info, className: 'text-brand-ink' },
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const nextId = useRef(0)

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((t) => t.id !== id))
  }, [])

  const toast = useCallback(
    (message: string, tone: ToastTone = 'success') => {
      const id = nextId.current++
      setToasts((current) => [...current, { id, tone, message }])
      window.setTimeout(() => dismiss(id), 4500)
    },
    [dismiss]
  )

  const value = useMemo(() => ({ toast }), [toast])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        // Errors interrupt; successes wait their turn.
        aria-live="polite"
        // No celular a barra de navegação ocupa a base da tela; o toast sobe
        // acima dela para não cobrir os ícones.
        className={cn(
          'pointer-events-none fixed inset-x-0 z-50 flex flex-col items-center gap-2 p-4 sm:items-end',
          'bottom-[calc(4rem+env(safe-area-inset-bottom))] lg:bottom-0'
        )}
      >
        {toasts.map(({ id, tone, message }) => {
          const { icon: Icon, className } = TONE_STYLES[tone]
          return (
            <div
              key={id}
              role={tone === 'error' ? 'alert' : undefined}
              className={cn(
                'pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl',
                'border border-line bg-surface px-4 py-3 shadow-[var(--shadow-pop)]'
              )}
            >
              <Icon aria-hidden className={cn('mt-0.5 size-4 shrink-0', className)} />
              <p className="flex-1 text-sm text-ink">{message}</p>
              <button
                onClick={() => dismiss(id)}
                aria-label="Dispensar"
                className="text-ink-3 transition-colors hover:text-ink"
              >
                <X className="size-4" />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used within a ToastProvider')
  return ctx
}
