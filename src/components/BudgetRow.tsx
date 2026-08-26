import type { ReactNode } from 'react'
import { AlertTriangle, Check, CircleAlert } from 'lucide-react'
import { formatCurrency, formatPercent } from '../lib/format'
import type { BudgetProgress } from '../hooks/useDashboard'

/** Status is carried by an icon and a word, never by colour alone. */
function statusOf(ratio: number) {
  if (ratio > 1) {
    return { icon: CircleAlert, label: 'Estourado', className: 'text-crit', bar: 'var(--c-crit)' }
  }
  if (ratio >= 0.8) {
    return { icon: AlertTriangle, label: 'Atenção', className: 'text-ink-2', bar: 'var(--c-warn)' }
  }
  return { icon: Check, label: 'No limite', className: 'text-income-ink', bar: 'var(--c-income)' }
}

interface Props {
  item: BudgetProgress
  action?: ReactNode
}

export function BudgetRow({ item, action }: Props) {
  const { icon: Icon, label, className, bar } = statusOf(item.ratio)
  const remaining = Number(item.budget.amount) - item.spent

  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <span className="flex min-w-0 items-center gap-2">
          <span
            aria-hidden
            className="size-2 shrink-0 rounded-full"
            style={{ backgroundColor: item.categoryColor }}
          />
          <span className="truncate text-sm text-ink">{item.categoryName}</span>
        </span>
        <span className="flex shrink-0 items-center gap-2">
          <span className="tabular text-sm font-medium text-ink">
            {formatCurrency(item.spent)}
          </span>
          <span className="text-xs text-ink-3">de {formatCurrency(Number(item.budget.amount))}</span>
          {action}
        </span>
      </div>

      <div
        className="h-2 overflow-hidden rounded-full bg-elevated"
        role="progressbar"
        aria-valuenow={Math.round(item.ratio * 100)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`${item.categoryName}: ${formatPercent(item.ratio)} do orçamento`}
      >
        <div
          className="h-full rounded-full transition-[width] duration-500"
          style={{ width: `${Math.min(item.ratio, 1) * 100}%`, backgroundColor: bar }}
        />
      </div>

      <p className={`mt-1.5 flex items-center gap-1.5 text-xs ${className}`}>
        <Icon aria-hidden className="size-3.5 shrink-0" />
        <span>{label}</span>
        <span className="tabular text-ink-3">
          · {formatPercent(item.ratio)} usado ·{' '}
          {remaining >= 0
            ? `${formatCurrency(remaining)} restante`
            : `${formatCurrency(Math.abs(remaining))} acima`}
        </span>
      </p>
    </div>
  )
}
