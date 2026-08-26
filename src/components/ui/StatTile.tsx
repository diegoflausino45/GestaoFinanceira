import type { ComponentType } from 'react'
import { Minus, TrendingDown, TrendingUp } from 'lucide-react'
import { formatCurrency, formatPercent } from '../../lib/format'
import { Skeleton } from './Feedback'
import { cn } from '../../lib/cn'

type Tone = 'neutral' | 'income' | 'expense'

const VALUE_TONES: Record<Tone, string> = {
  neutral: 'text-ink',
  income: 'text-income-ink',
  expense: 'text-expense-ink',
}

interface StatTileProps {
  label: string
  value: number
  tone?: Tone
  icon: ComponentType<{ className?: string }>
  /** Previous-period value; renders a signed delta when provided. */
  previous?: number
  /** Higher is better for balance and income, worse for expenses. */
  higherIsBetter?: boolean
  loading?: boolean
}

export function StatTile({
  label,
  value,
  tone = 'neutral',
  icon: Icon,
  previous,
  higherIsBetter = true,
  loading = false,
}: StatTileProps) {
  return (
    <div className="rounded-xl border border-line bg-surface p-4 shadow-[var(--shadow-card)]">
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="text-xs font-medium tracking-wide text-ink-3 uppercase">{label}</span>
        <Icon aria-hidden className="size-4 text-ink-3" />
      </div>
      {loading ? (
        <Skeleton className="h-8 w-32" />
      ) : (
        <p className={cn('text-2xl font-semibold tracking-tight', VALUE_TONES[tone])}>
          {formatCurrency(value)}
        </p>
      )}
      {!loading && previous !== undefined && (
        <Delta current={value} previous={previous} higherIsBetter={higherIsBetter} />
      )}
    </div>
  )
}

function Delta({
  current,
  previous,
  higherIsBetter,
}: {
  current: number
  previous: number
  higherIsBetter: boolean
}) {
  const diff = current - previous

  if (previous === 0) {
    return (
      <p className="mt-1.5 text-xs text-ink-3">
        {diff === 0 ? 'Igual ao mês anterior' : 'Sem base no mês anterior'}
      </p>
    )
  }

  const change = diff / Math.abs(previous)
  const rising = diff > 0
  const flat = diff === 0
  const good = higherIsBetter ? rising : !rising

  const Icon = flat ? Minus : rising ? TrendingUp : TrendingDown

  return (
    <p
      className={cn(
        'mt-1.5 flex items-center gap-1 text-xs',
        // The icon and the sign carry the meaning; colour only reinforces it.
        flat ? 'text-ink-3' : good ? 'text-income-ink' : 'text-expense-ink'
      )}
    >
      <Icon aria-hidden className="size-3.5 shrink-0" />
      <span className="tabular">
        {rising ? '+' : ''}
        {formatPercent(change, 1)}
      </span>
      <span className="text-ink-3">vs. mês anterior</span>
    </p>
  )
}

interface RateTileProps {
  label: string
  rate: number | null
  loading?: boolean
}

export function RateTile({ label, rate, loading = false }: RateTileProps) {
  return (
    <div className="rounded-xl border border-line bg-surface p-4 shadow-[var(--shadow-card)]">
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="text-xs font-medium tracking-wide text-ink-3 uppercase">{label}</span>
        <TrendingUp aria-hidden className="size-4 text-ink-3" />
      </div>
      {loading ? (
        <Skeleton className="h-8 w-24" />
      ) : rate === null ? (
        <>
          <p className="text-2xl font-semibold tracking-tight text-ink-3">—</p>
          <p className="mt-1.5 text-xs text-ink-3">Sem receitas no período</p>
        </>
      ) : (
        <>
          <p
            className={cn(
              'text-2xl font-semibold tracking-tight',
              rate >= 0 ? 'text-ink' : 'text-expense-ink'
            )}
          >
            {formatPercent(rate, 1)}
          </p>
          <p className="mt-1.5 text-xs text-ink-3">
            {rate >= 0 ? 'da receita guardada' : 'gasto acima da receita'}
          </p>
        </>
      )}
    </div>
  )
}
