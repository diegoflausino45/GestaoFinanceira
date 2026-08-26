// NOTE: these must stay `type` aliases, not `interface`. Supabase's generated
// client requires an implicit index signature, which interfaces do not have —
// with `interface` every query silently resolves to `never`.

export type TransactionType = 'income' | 'expense'

export type AccountKind = 'checking' | 'savings' | 'credit_card' | 'cash' | 'investment'

/** 'borrowed': peguei emprestado. 'lent': emprestei para alguém. */
export type LoanDirection = 'borrowed' | 'lent'

/** Price: parcela fixa. SAC: amortização fixa, parcela decrescente. */
export type AmortizationKind = 'price' | 'sac'

export type Account = {
  id: string
  user_id: string
  name: string
  kind: AccountKind
  opening_balance: number
  /** Só usado em kind = 'credit_card'; zero significa "sem limite definido". */
  credit_limit: number
  /** Dia do fechamento da fatura, 1–31. Null enquanto o cartão não é configurado. */
  statement_day: number | null
  /** Dia do vencimento da fatura, 1–31. */
  due_day: number | null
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
  /** Set when the row was posted from a loan. */
  loan_id: string | null
  /** 0 = desembolso do principal; 1..n = parcela do empréstimo. */
  loan_installment_no: number | null
  type: TransactionType
  amount: number
  description: string
  notes: string
  occurred_on: string
  /** Shared by the N parcelas of one credit-card purchase. */
  installment_group: string | null
  installment_no: number | null
  installment_total: number | null
  /**
   * Shared by the two legs of a transfer (pagamento de fatura, por exemplo).
   * Estas linhas movem dinheiro entre contas e ficam fora dos totais de
   * receita e despesa — senão o gasto seria contado duas vezes.
   */
  transfer_group: string | null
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

/** Um empréstimo é um template: o cronograma sai dos termos, não do banco. */
export type Loan = {
  id: string
  user_id: string
  name: string
  direction: LoanDirection
  amortization: AmortizationKind
  principal: number
  /** Juros ao mês em porcento — 1.99 é 1,99% a.m. */
  interest_rate: number
  installments: number
  first_due_date: string
  account_id: string | null
  category_id: string | null
  counterparty: string
  notes: string
  archived: boolean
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
      accounts: TableOf<
        Account,
        | 'kind'
        | 'opening_balance'
        | 'credit_limit'
        | 'statement_day'
        | 'due_day'
        | 'color'
        | 'archived'
      >
      categories: TableOf<Category, 'color' | 'icon' | 'archived'>
      transactions: TableOf<
        Transaction,
        | 'category_id'
        | 'account_id'
        | 'recurring_id'
        | 'loan_id'
        | 'loan_installment_no'
        | 'description'
        | 'notes'
        | 'occurred_on'
        | 'installment_group'
        | 'installment_no'
        | 'installment_total'
        | 'transfer_group'
      >
      budgets: TableOf<Budget>
      recurring_entries: TableOf<
        RecurringEntry,
        'category_id' | 'account_id' | 'active' | 'start_month' | 'end_month' | 'notes'
      >
      loans: TableOf<
        Loan,
        | 'direction'
        | 'amortization'
        | 'interest_rate'
        | 'account_id'
        | 'category_id'
        | 'counterparty'
        | 'notes'
        | 'archived'
      >
    }
    Views: { [_ in never]: never }
    Functions: { [_ in never]: never }
    Enums: {
      transaction_type: TransactionType
      account_kind: AccountKind
      loan_direction: LoanDirection
      amortization_kind: AmortizationKind
    }
    CompositeTypes: { [_ in never]: never }
  }
}
