import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import type { Transaction, TransactionType } from '../types/database'

export interface TransactionFilters {
  start: string
  end: string
  type: TransactionType | 'all'
  categoryId: string | 'all'
  accountId: string | 'all'
  search: string
}

interface Result {
  transactions: Transaction[]
  total: number
  loading: boolean
  error: string | null
  refresh: () => Promise<void>
}

export const PAGE_SIZE = 15

export function useTransactions(filters: TransactionFilters, page: number): Result {
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const { start, end, type, categoryId, accountId, search } = filters

  const refresh = useCallback(async () => {
    setLoading(true)

    let query = supabase
      .from('transactions')
      .select('*', { count: 'exact' })
      .gte('occurred_on', start)
      .lte('occurred_on', end)

    if (type !== 'all') query = query.eq('type', type)
    if (categoryId !== 'all') query = query.eq('category_id', categoryId)
    if (accountId !== 'all') query = query.eq('account_id', accountId)

    const term = search.trim()
    if (term) {
      // Commas and parentheses would be read as PostgREST filter syntax.
      const safe = term.replace(/[,()]/g, ' ')
      query = query.or(`description.ilike.%${safe}%,notes.ilike.%${safe}%`)
    }

    const from = page * PAGE_SIZE
    const { data, error, count } = await query
      .order('occurred_on', { ascending: false })
      .order('created_at', { ascending: false })
      .range(from, from + PAGE_SIZE - 1)

    setError(error?.message ?? null)
    setTransactions(data ?? [])
    setTotal(count ?? 0)
    setLoading(false)
  }, [start, end, type, categoryId, accountId, search, page])

  useEffect(() => {
    refresh()
  }, [refresh])

  return { transactions, total, loading, error, refresh }
}
