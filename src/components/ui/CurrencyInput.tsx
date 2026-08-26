import { useEffect, useState } from 'react'
import { cn } from '../../lib/cn'

interface CurrencyInputProps {
  id?: string
  value: number | null
  onChange: (value: number | null) => void
  required?: boolean
  autoFocus?: boolean
  className?: string
}

function toDisplay(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

/**
 * Digits accumulate from the right, the way a card terminal behaves: typing
 * "1", "2", "5" reads 0,01 → 0,12 → 1,25. Avoids the ambiguity of a free-text
 * field where "1.5" could mean one and a half or one thousand five hundred.
 */
export function CurrencyInput({
  id,
  value,
  onChange,
  required,
  autoFocus,
  className,
}: CurrencyInputProps) {
  const [display, setDisplay] = useState(() => (value == null ? '' : toDisplay(Math.round(value * 100))))

  // Reflect resets and edits driven from outside (e.g. opening the form on another row).
  useEffect(() => {
    setDisplay(value == null ? '' : toDisplay(Math.round(value * 100)))
  }, [value])

  function handleChange(raw: string) {
    const digits = raw.replace(/\D/g, '').slice(0, 12)
    if (!digits) {
      setDisplay('')
      onChange(null)
      return
    }
    const cents = Number(digits)
    setDisplay(toDisplay(cents))
    onChange(cents / 100)
  }

  return (
    <div className="relative">
      <span
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-ink-3"
      >
        R$
      </span>
      <input
        id={id}
        inputMode="numeric"
        required={required}
        autoFocus={autoFocus}
        value={display}
        onChange={(e) => handleChange(e.target.value)}
        placeholder="0,00"
        className={cn(
          'tabular h-10 w-full rounded-lg border border-line bg-surface pr-3 pl-9 text-right text-sm text-ink',
          'placeholder:text-ink-3 transition-colors duration-150',
          'hover:border-line-strong focus:border-brand focus:outline-none',
          className
        )}
      />
    </div>
  )
}
