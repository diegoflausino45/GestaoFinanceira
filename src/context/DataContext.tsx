import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from './AuthContext'
import type { Account, Category } from '../types/database'

interface DataContextValue {
  categories: Category[]
  accounts: Account[]
  loading: boolean
  error: string | null
  refresh: () => Promise<void>
  categoryById: (id: string | null) => Category | undefined
  accountById: (id: string | null) => Account | undefined
}

const DataContext = createContext<DataContextValue | undefined>(undefined)

/**
 * Categories and accounts are read by nearly every screen and change rarely, so
 * they are fetched once here instead of by each page.
 */
export function DataProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const [categories, setCategories] = useState<Category[]>([])
  const [accounts, setAccounts] = useState<Account[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    if (!user) {
      setCategories([])
      setAccounts([])
      setLoading(false)
      return
    }
    setLoading(true)
    const [catRes, accRes] = await Promise.all([
      supabase.from('categories').select('*').order('name'),
      supabase.from('accounts').select('*').order('name'),
    ])
    const failure = catRes.error ?? accRes.error
    setError(failure?.message ?? null)
    setCategories(catRes.data ?? [])
    setAccounts(accRes.data ?? [])
    setLoading(false)
  }, [user])

  useEffect(() => {
    refresh()
  }, [refresh])

  const value = useMemo<DataContextValue>(
    () => ({
      categories,
      accounts,
      loading,
      error,
      refresh,
      categoryById: (id) => (id ? categories.find((c) => c.id === id) : undefined),
      accountById: (id) => (id ? accounts.find((a) => a.id === id) : undefined),
    }),
    [categories, accounts, loading, error, refresh]
  )

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>
}

export function useData() {
  const ctx = useContext(DataContext)
  if (!ctx) throw new Error('useData must be used within a DataProvider')
  return ctx
}
