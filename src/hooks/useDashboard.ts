import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { addMonths, formatMonthShort, monthRange, startOfMonth, toDateOnly } from '../lib/format'
import { isDue } from './useRecurring'
import type { Budget, RecurringEntry, Transaction } from '../types/database'

const TREND_MONTHS = 6

export interface MonthPoint {
  key: string
  label: string
  income: number
  expense: number
}

export interface CategoryTotal {
  categoryId: string | null
  name: string
  color: string
  total: number
  share: number
}

export interface BudgetProgress {
  budget: Budget
  categoryName: string
  categoryColor: string
  spent: number
  ratio: number
}

interface Result {
  loading: boolean
  error: string | null
  income: number
  expense: number
  balance: number
  savingsRate: number | null
  previousBalance: number
  trend: MonthPoint[]
  topCategories: CategoryTotal[]
  recent: Transaction[]
  budgets: BudgetProgress[]
  /** Fixed entries due this month that have not been posted yet. */
  pendingRecurring: { count: number; net: number }
  refresh: () => Promise<void>
}

interface Lookup {
  name: string
  color: string
}

export function useDashboard(
  month: Date,
  categoryLookup: Map<string, Lookup>
): Result {
  const [rows, setRows] = useState<Transaction[]>([])
  const [budgetRows, setBudgetRows] = useState<Budget[]>([])
  const [recurringRows, setRecurringRows] = useState<RecurringEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const monthKey = toDateOnly(startOfMonth(month))

  const refresh = useCallback(async () => {
    setLoading(true)

    // One window wide enough for both the current month and the trend strip.
    const windowStart = toDateOnly(addMonths(startOfMonth(month), -(TREND_MONTHS - 1)))
    const windowEnd = monthRange(month).end

    const [txRes, budgetRes, recurringRes] = await Promise.all([
      supabase
        .from('transactions')
        .select('*')
        .gte('occurred_on', windowStart)
        .lte('occurred_on', windowEnd)
        .order('occurred_on', { ascending: false }),
      supabase.from('budgets').select('*').eq('month', monthKey),
      supabase.from('recurring_entries').select('*').eq('active', true),
    ])

    setError(txRes.error?.message ?? budgetRes.error?.message ?? recurringRes.error?.message ?? null)
    setRows(txRes.data ?? [])
    setBudgetRows(budgetRes.data ?? [])
    setRecurringRows(recurringRes.data ?? [])
    setLoading(false)
  }, [month, monthKey])

  useEffect(() => {
    refresh()
  }, [refresh])

  return useMemo(() => {
    const { start, end } = monthRange(month)

    // Transferências apenas movem dinheiro entre contas — pagar a fatura do
    // cartão é o caso típico. Contá-las como despesa dobraria o gasto que já
    // foi registrado na compra, então ficam de fora de tudo daqui para baixo.
    const ledger = rows.filter((t) => t.transfer_group === null)
    const inMonth = ledger.filter((t) => t.occurred_on >= start && t.occurred_on <= end)

    const income = sum(inMonth.filter((t) => t.type === 'income'))
    const expense = sum(inMonth.filter((t) => t.type === 'expense'))
    const balance = income - expense

    const previous = monthRange(addMonths(startOfMonth(month), -1))
    const previousRows = ledger.filter(
      (t) => t.occurred_on >= previous.start && t.occurred_on <= previous.end
    )
    const previousBalance =
      sum(previousRows.filter((t) => t.type === 'income')) -
      sum(previousRows.filter((t) => t.type === 'expense'))

    const trend: MonthPoint[] = []
    for (let offset = TREND_MONTHS - 1; offset >= 0; offset--) {
      const point = addMonths(startOfMonth(month), -offset)
      const range = monthRange(point)
      const slice = ledger.filter((t) => t.occurred_on >= range.start && t.occurred_on <= range.end)
      trend.push({
        key: range.start,
        label: formatMonthShort(point),
        income: sum(slice.filter((t) => t.type === 'income')),
        expense: sum(slice.filter((t) => t.type === 'expense')),
      })
    }

    const byCategory = new Map<string | null, number>()
    for (const t of inMonth) {
      if (t.type !== 'expense') continue
      byCategory.set(t.category_id, (byCategory.get(t.category_id) ?? 0) + Number(t.amount))
    }

    const topCategories: CategoryTotal[] = Array.from(byCategory.entries())
      .map(([categoryId, total]) => {
        const lookup = categoryId ? categoryLookup.get(categoryId) : undefined
        return {
          categoryId,
          name: lookup?.name ?? 'Sem categoria',
          color: lookup?.color ?? '#767570',
          total,
          share: expense > 0 ? total / expense : 0,
        }
      })
      .sort((a, b) => b.total - a.total)

    const budgets: BudgetProgress[] = budgetRows
      .map((budget) => {
        const lookup = categoryLookup.get(budget.category_id)
        const spent = byCategory.get(budget.category_id) ?? 0
        return {
          budget,
          categoryName: lookup?.name ?? 'Categoria removida',
          categoryColor: lookup?.color ?? '#767570',
          spent,
          ratio: Number(budget.amount) > 0 ? spent / Number(budget.amount) : 0,
        }
      })
      .sort((a, b) => b.ratio - a.ratio)

    const postedIds = new Set(inMonth.map((t) => t.recurring_id).filter(Boolean))
    const stillPending = recurringRows.filter(
      (entry) => isDue(entry, monthKey) && !postedIds.has(entry.id)
    )
    const pendingRecurring = {
      count: stillPending.length,
      net: stillPending.reduce(
        (total, entry) => total + (entry.type === 'income' ? 1 : -1) * Number(entry.amount),
        0
      ),
    }

    return {
      loading,
      error,
      income,
      expense,
      balance,
      savingsRate: income > 0 ? balance / income : null,
      previousBalance,
      trend,
      topCategories,
      recent: inMonth.slice(0, 6),
      budgets,
      pendingRecurring,
      refresh,
    }
  }, [rows, budgetRows, recurringRows, month, monthKey, categoryLookup, loading, error, refresh])
}

function sum(rows: Transaction[]): number {
  return rows.reduce((total, row) => total + Number(row.amount), 0)
}
