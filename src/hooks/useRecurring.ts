import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { monthRange, occurrenceDate, startOfMonth, toDateOnly } from '../lib/format'
import type { RecurringEntry, Transaction } from '../types/database'

export interface RecurringStatus {
  entry: RecurringEntry
  /** Falls inside the entry's start/end window and the entry is active. */
  due: boolean
  /** The transaction already posted for this month, if any. */
  posted: Transaction | null
  occursOn: string
}

interface Result {
  items: RecurringStatus[]
  pending: RecurringStatus[]
  totals: { income: number; expense: number }
  loading: boolean
  error: string | null
  refresh: () => Promise<void>
}

/** Active, inside its window, and not yet posted for this month. */
export function isDue(entry: RecurringEntry, monthKey: string): boolean {
  if (!entry.active) return false
  if (entry.start_month > monthKey) return false
  if (entry.end_month && entry.end_month < monthKey) return false
  return true
}

export function useRecurring(month: Date): Result {
  const [entries, setEntries] = useState<RecurringEntry[]>([])
  const [posted, setPosted] = useState<Transaction[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const monthKey = toDateOnly(startOfMonth(month))

  const refresh = useCallback(async () => {
    setLoading(true)
    const { start, end } = monthRange(month)

    const [entryRes, txRes] = await Promise.all([
      supabase.from('recurring_entries').select('*').order('day_of_month'),
      supabase
        .from('transactions')
        .select('*')
        .not('recurring_id', 'is', null)
        .gte('occurred_on', start)
        .lte('occurred_on', end),
    ])

    setError(entryRes.error?.message ?? txRes.error?.message ?? null)
    setEntries(entryRes.data ?? [])
    setPosted(txRes.data ?? [])
    setLoading(false)
  }, [month])

  useEffect(() => {
    refresh()
  }, [refresh])

  return useMemo(() => {
    const byRecurringId = new Map(posted.map((tx) => [tx.recurring_id, tx]))

    const items: RecurringStatus[] = entries.map((entry) => ({
      entry,
      due: isDue(entry, monthKey),
      posted: byRecurringId.get(entry.id) ?? null,
      occursOn: occurrenceDate(month, entry.day_of_month),
    }))

    const pending = items.filter((item) => item.due && !item.posted)

    // Everything expected this month, whether posted yet or not.
    const expected = items.filter((item) => item.due)
    const totals = {
      income: sumOf(expected, 'income'),
      expense: sumOf(expected, 'expense'),
    }

    return { items, pending, totals, loading, error, refresh }
  }, [entries, posted, month, monthKey, loading, error, refresh])
}

function sumOf(items: RecurringStatus[], type: 'income' | 'expense'): number {
  return items
    .filter((item) => item.entry.type === type)
    .reduce((total, item) => total + Number(item.entry.amount), 0)
}
