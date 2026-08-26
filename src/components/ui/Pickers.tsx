import { Check } from 'lucide-react'
import { CATEGORY_COLORS } from '../../lib/palette'
import { CATEGORY_ICON_KEYS, categoryIcon } from '../../lib/icons'
import { cn } from '../../lib/cn'

interface ColorPickerProps {
  value: string
  onChange: (hex: string) => void
}

/**
 * A fixed set rather than a free colour input: the eight slots are the ones
 * validated for colour-vision separation, so charts stay readable no matter
 * which combination of categories a user ends up with.
 */
export function ColorPicker({ value, onChange }: ColorPickerProps) {
  return (
    <div role="radiogroup" aria-label="Cor" className="flex flex-wrap gap-2">
      {CATEGORY_COLORS.map(({ hex, label }) => {
        const selected = value.toLowerCase() === hex.toLowerCase()
        return (
          <button
            key={hex}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={label}
            title={label}
            onClick={() => onChange(hex)}
            style={{ backgroundColor: hex }}
            className={cn(
              'flex size-8 items-center justify-center rounded-full transition-transform duration-150',
              'hover:scale-110',
              selected && 'ring-2 ring-ink ring-offset-2 ring-offset-surface'
            )}
          >
            {selected && <Check aria-hidden className="size-4 text-white drop-shadow" />}
          </button>
        )
      })}
    </div>
  )
}

interface IconPickerProps {
  value: string
  onChange: (key: string) => void
}

export function IconPicker({ value, onChange }: IconPickerProps) {
  return (
    <div
      role="radiogroup"
      aria-label="Ícone"
      className="grid max-h-32 grid-cols-8 gap-1.5 overflow-y-auto rounded-lg border border-line p-2"
    >
      {CATEGORY_ICON_KEYS.map((key) => {
        const Icon = categoryIcon(key)
        const selected = value === key
        return (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={key}
            onClick={() => onChange(key)}
            className={cn(
              'flex aspect-square items-center justify-center rounded-md transition-colors duration-150',
              selected ? 'bg-brand-solid text-white' : 'text-ink-2 hover:bg-elevated'
            )}
          >
            <Icon className="size-4" />
          </button>
        )
      })}
    </div>
  )
}
