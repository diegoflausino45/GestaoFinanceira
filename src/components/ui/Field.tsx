import { useId, useState } from 'react'
import type {
  ComponentPropsWithRef,
  FocusEvent,
  KeyboardEvent,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react'
import { Eye, EyeOff, Lock, TriangleAlert } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '../../lib/cn'

const CONTROL = cn(
  'w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink',
  'placeholder:text-ink-3 transition-colors duration-150',
  'hover:border-line-strong focus:border-brand focus:outline-none',
  'aria-[invalid=true]:border-crit/60',
  'disabled:cursor-not-allowed disabled:opacity-60'
)

interface FieldProps {
  label: string
  hint?: string
  error?: string
  className?: string
  children: (id: string) => ReactNode
}

export function Field({ label, hint, error, className, children }: FieldProps) {
  const id = useId()
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className="text-sm font-medium text-ink-2">
        {label}
      </label>
      {children(id)}
      {error ? (
        <p className="text-xs text-crit">{error}</p>
      ) : hint ? (
        <p className="text-xs text-ink-3">{hint}</p>
      ) : null}
    </div>
  )
}

interface TextInputProps extends ComponentPropsWithRef<'input'> {
  /** Rendered inside the control, on the left — purely a scanning aid. */
  icon?: LucideIcon
}

export function TextInput({ className, icon: Icon, ...props }: TextInputProps) {
  if (!Icon) return <input {...props} className={cn(CONTROL, 'h-10', className)} />

  return (
    <div className="relative">
      <Icon
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3"
      />
      <input {...props} className={cn(CONTROL, 'h-10 pl-9', className)} />
    </div>
  )
}

/**
 * Senha com olho de revelar e aviso de Caps Lock. O aviso existe porque a
 * falha mais comum no login é a tecla ligada sem o usuário perceber — e o
 * campo mascarado não deixa isso aparecer.
 */
export function PasswordInput({
  className,
  onKeyDown,
  onKeyUp,
  onBlur,
  ...props
}: ComponentPropsWithRef<'input'>) {
  const [visible, setVisible] = useState(false)
  const [capsOn, setCapsOn] = useState(false)

  function trackCaps(event: KeyboardEvent<HTMLInputElement>) {
    setCapsOn(event.getModifierState('CapsLock'))
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div className="relative">
        <Lock
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3"
        />
        <input
          {...props}
          type={visible ? 'text' : 'password'}
          onKeyDown={(event) => {
            trackCaps(event)
            onKeyDown?.(event)
          }}
          onKeyUp={(event) => {
            trackCaps(event)
            onKeyUp?.(event)
          }}
          onBlur={(event: FocusEvent<HTMLInputElement>) => {
            setCapsOn(false)
            onBlur?.(event)
          }}
          className={cn(CONTROL, 'h-10 pr-10 pl-9', className)}
        />
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? 'Ocultar senha' : 'Mostrar senha'}
          aria-pressed={visible}
          className={cn(
            'absolute top-1/2 right-1 flex size-8 -translate-y-1/2 items-center justify-center',
            'rounded-md text-ink-3 transition-colors duration-150 hover:text-ink'
          )}
        >
          {visible ? <EyeOff aria-hidden className="size-4" /> : <Eye aria-hidden className="size-4" />}
        </button>
      </div>

      {capsOn && (
        <p className="flex items-center gap-1.5 text-xs text-ink-2">
          <TriangleAlert aria-hidden className="size-3.5 shrink-0 text-warn" />
          Caps Lock está ligado.
        </p>
      )}
    </div>
  )
}

export function TextArea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={cn(CONTROL, 'py-2 leading-relaxed', className)} />
}

export function SelectInput({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={cn(CONTROL, 'h-10 cursor-pointer pr-8', className)} />
}
