import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { formatCurrency, formatCurrencyCompact } from '../../lib/format'
import { useChartColors } from './useChartColors'
import type { MonthPoint } from '../../hooks/useDashboard'

interface Props {
  data: MonthPoint[]
}

/** Recharts hands the tooltip the row it is hovering; that row is our MonthPoint. */
type TooltipRenderProps = {
  active?: boolean
  payload?: readonly { payload?: MonthPoint }[]
}

/**
 * Two series on one shared currency axis — never a second y-scale. Both are in
 * BRL, so they are directly comparable and a dual axis would invent a crossing
 * that is not in the data.
 */
export function MonthlyTrendChart({ data }: Props) {
  const colors = useChartColors()

  const series = [
    { key: 'income' as const, label: 'Receitas', color: colors.income },
    { key: 'expense' as const, label: 'Despesas', color: colors.expense },
  ]

  function renderTooltip({ active, payload }: TooltipRenderProps) {
    if (!active || !payload?.length) return null
    const point = payload[0]?.payload
    if (!point) return null
    return (
      <div className="rounded-lg border border-line bg-surface px-3 py-2 shadow-[var(--shadow-pop)]">
        <p className="mb-1.5 text-xs font-medium text-ink capitalize">{point.label}</p>
        {series.map(({ key, label, color }) => (
          <div key={key} className="flex items-center gap-2 text-xs">
            <span
              aria-hidden
              className="size-2 shrink-0 rounded-full"
              style={{ backgroundColor: color }}
            />
            <span className="text-ink-2">{label}</span>
            <span className="tabular ml-auto pl-3 font-medium text-ink">
              {formatCurrency(point[key])}
            </span>
          </div>
        ))}
        <div className="mt-1.5 flex items-center gap-2 border-t border-line pt-1.5 text-xs">
          <span className="text-ink-2">Saldo</span>
          <span className="tabular ml-auto pl-3 font-medium text-ink">
            {formatCurrency(point.income - point.expense)}
          </span>
        </div>
      </div>
    )
  }

  return (
    <div>
      {/* Identity never rests on colour alone: a legend is always present. */}
      <div className="mb-3 flex flex-wrap items-center gap-4">
        {series.map(({ key, label, color }) => (
          <span key={key} className="flex items-center gap-2 text-xs text-ink-2">
            <span
              aria-hidden
              className="h-0.5 w-4 rounded-full"
              style={{ backgroundColor: color }}
            />
            {label}
          </span>
        ))}
      </div>

      <ResponsiveContainer width="100%" height={260}>
        <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 4 }}>
          <CartesianGrid stroke={colors.grid} strokeDasharray="0" vertical={false} />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={{ stroke: colors.axis }}
            tick={{ fill: colors.ink3, fontSize: 12 }}
            dy={6}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={64}
            tick={{ fill: colors.ink3, fontSize: 12 }}
            tickFormatter={(value: number) => formatCurrencyCompact(value)}
          />
          {/* Recharts types `content` against its own generic payload shape, which
              is wider than what this chart can actually receive. */}
          <Tooltip
            content={renderTooltip as unknown as undefined}
            cursor={{ stroke: colors.axis, strokeWidth: 1 }}
          />
          {series.map(({ key, label, color }) => (
            <Line
              key={key}
              name={label}
              type="monotone"
              dataKey={key}
              stroke={color}
              strokeWidth={2}
              dot={{ r: 4, fill: color, stroke: colors.surface, strokeWidth: 2 }}
              activeDot={{ r: 6, fill: color, stroke: colors.surface, strokeWidth: 2 }}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
