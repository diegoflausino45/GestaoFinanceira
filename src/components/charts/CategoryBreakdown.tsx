import { formatCurrency, formatPercent } from '../../lib/format'
import type { CategoryTotal } from '../../hooks/useDashboard'

interface Props {
  data: CategoryTotal[]
  limit?: number
}

/**
 * Ranked horizontal bars rather than a pie: the job is comparing magnitudes,
 * and length on a shared baseline is read far more accurately than angle.
 * Every bar carries a visible name and value, so colour is reinforcement only.
 */
export function CategoryBreakdown({ data, limit = 6 }: Props) {
  const visible = data.slice(0, limit)
  const rest = data.slice(limit)

  const rows = [...visible]
  if (rest.length > 0) {
    // A ninth hue is never generated — the tail folds into one "Outras" row.
    rows.push({
      categoryId: null,
      name: `Outras (${rest.length})`,
      color: '#767570',
      total: rest.reduce((sum, item) => sum + item.total, 0),
      share: rest.reduce((sum, item) => sum + item.share, 0),
    })
  }

  const max = Math.max(...rows.map((row) => row.total), 1)

  return (
    <ul className="flex flex-col gap-3">
      {rows.map((row) => (
        <li key={row.categoryId ?? row.name}>
          <div className="mb-1.5 flex items-baseline justify-between gap-3">
            <span className="flex min-w-0 items-center gap-2">
              <span
                aria-hidden
                className="size-2 shrink-0 rounded-full"
                style={{ backgroundColor: row.color }}
              />
              <span className="truncate text-sm text-ink">{row.name}</span>
            </span>
            <span className="flex shrink-0 items-baseline gap-2">
              <span className="tabular text-xs text-ink-3">{formatPercent(row.share)}</span>
              <span className="tabular text-sm font-medium text-ink">
                {formatCurrency(row.total)}
              </span>
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-elevated">
            <div
              className="h-full rounded-full transition-[width] duration-500"
              style={{
                width: `${Math.max((row.total / max) * 100, 2)}%`,
                backgroundColor: row.color,
              }}
            />
          </div>
        </li>
      ))}
    </ul>
  )
}
