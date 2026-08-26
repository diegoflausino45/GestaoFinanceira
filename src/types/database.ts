// NOTE: these must stay `type` aliases, not `interface`. Supabase's generated
// client requires an implicit index signature, which interfaces do not have —
// with `interface` every query silently resolves to `never`.

export type TransactionType = 'income' | 'expense'

export type AccountKind = 'checking' | 'savings' | 'credit_card' | 'cash' | 'investment'

export type Account = {
  id: string
  user_id: string
  name: string
  kind: AccountKind
  opening_balance: number
  color: string
  archived: boolean
  created_at: string
  updated_at: string
}

export type Category = {
  id: string
  user_id: string
  name: string
  type: TransactionType
  color: string
  icon: string
  archived: boolean
  created_at: string
  updated_at: string
}

export type Transaction = {
  id: string
  user_id: string
  category_id: string | null
  account_id: string | null
  /** Set when the row was posted from a recurring template. */
  recurring_id: string | null
  type: TransactionType
  amount: number
  description: string
  notes: string
  occurred_on: string
  created_at: string
  updated_at: string
}

/** A fixed monthly amount (rent, salary) — a template, not a transaction. */
export type RecurringEntry = {
  id: string
  user_id: string
  type: TransactionType
  amount: number
  description: string
  category_id: string | null
  account_id: string | null
  /** 1–31; clamped to the last day of shorter months when posted. */
  day_of_month: number
  active: boolean
  start_month: string
  end_month: string | null
  notes: string
  created_at: string
  updated_at: string
}

export type Budget = {
  id: string
  user_id: string
  category_id: string
  month: string
  amount: number
  created_at: string
  updated_at: string
}

/** Set by the database — never sent by the client. */
type Managed = 'id' | 'user_id' | 'created_at' | 'updated_at'

type Prettify<T> = { [K in keyof T]: T[K] }

/** `Optional` lists the columns that carry a DB default, so inserts may omit them. */
type TableOf<Row, Optional extends keyof Row = never> = {
  Row: Row
  Insert: Prettify<Omit<Row, Managed | Optional> & Partial<Pick<Row, Optional>>>
  Update: Partial<Omit<Row, Managed>>
  Relationships: []
}

export type Database = {
  public: {
    Tables: {
      accounts: TableOf<Account, 'kind' | 'opening_balance' | 'color' | 'archived'>
      categories: TableOf<Category, 'color' | 'icon' | 'archived'>
      transactions: TableOf<
        Transaction,
        'category_id' | 'account_id' | 'recurring_id' | 'description' | 'notes' | 'occurred_on'
      >
      budgets: TableOf<Budget>
      recurring_entries: TableOf<
        RecurringEntry,
        'category_id' | 'account_id' | 'active' | 'start_month' | 'end_month' | 'notes'
      >
    }
    Views: { [_ in never]: never }
    Functions: { [_ in never]: never }
    Enums: {
      transaction_type: TransactionType
      account_kind: AccountKind
    }
    CompositeTypes: { [_ in never]: never }
  }
}
