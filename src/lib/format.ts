const currency = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
})

const currencyCompact = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  notation: 'compact',
  maximumFractionDigits: 1,
})

export function formatCurrency(value: number): string {
  return currency.format(value)
}

/** For axis ticks, where full precision would collide. */
export function formatCurrencyCompact(value: number): string {
  return currencyCompact.format(value)
}

export function formatPercent(value: number, digits = 0): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'percent',
    maximumFractionDigits: digits,
  }).format(value)
}

/**
 * Dates are stored as plain `date` columns (no timezone). Parsing them with
 * `new Date('2026-01-31')` would read them as UTC midnight and shift a day
 * backwards in Brazil, so build the date in local time instead.
 */
export function parseDateOnly(iso: string): Date {
  const [year, month, day] = iso.split('-').map(Number)
  return new Date(year, month - 1, day)
}

export function toDateOnly(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function formatDate(iso: string): string {
  return parseDateOnly(iso).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}

export function formatDateShort(iso: string): string {
  return parseDateOnly(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })
}

export function formatMonthLabel(date: Date): string {
  const label = date.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
  return label.charAt(0).toUpperCase() + label.slice(1)
}

export function formatMonthShort(date: Date): string {
  return date.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')
}

export function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1)
}

export function endOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0)
}

export function addMonths(date: Date, count: number): Date {
  return new Date(date.getFullYear(), date.getMonth() + count, 1)
}

export function monthRange(date: Date): { start: string; end: string } {
  return { start: toDateOnly(startOfMonth(date)), end: toDateOnly(endOfMonth(date)) }
}

export function todayISO(): string {
  return toDateOnly(new Date())
}

/**
 * The date a recurring entry lands on in a given month. A day-31 entry in
 * February falls on the 28th (or 29th) rather than spilling into March.
 */
export function occurrenceDate(month: Date, dayOfMonth: number): string {
  const lastDay = endOfMonth(month).getDate()
  return toDateOnly(new Date(month.getFullYear(), month.getMonth(), Math.min(dayOfMonth, lastDay)))
}
