import type { ReactNode } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { IconButton } from './Button'
import { formatMonthLabel } from '../../lib/format'

interface PageHeaderProps {
  title: string
  description?: string
  children?: ReactNode
}

export function PageHeader({ title, description, children }: PageHeaderProps) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-ink">{title}</h1>
        {description && <p className="mt-1 text-sm text-ink-3">{description}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  )
}

interface MonthNavProps {
  month: Date
  onChange: (month: Date) => void
}

export function MonthNav({ month, onChange }: MonthNavProps) {
  function shift(count: number) {
    onChange(new Date(month.getFullYear(), month.getMonth() + count, 1))
  }

  return (
    <div className="flex items-center gap-1 rounded-lg border border-line bg-surface p-1">
      <IconButton label="Mês anterior" onClick={() => shift(-1)}>
        <ChevronLeft className="size-4" />
      </IconButton>
      <span className="min-w-36 text-center text-sm font-medium text-ink">
        {formatMonthLabel(month)}
      </span>
      <IconButton label="Próximo mês" onClick={() => shift(1)}>
        <ChevronRight className="size-4" />
      </IconButton>
    </div>
  )
}
