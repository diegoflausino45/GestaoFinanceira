import {
  addMonths,
  endOfMonth,
  formatMonthLabel,
  parseDateOnly,
  startOfMonth,
  toDateOnly,
} from './format'
import type { Account, Transaction } from '../types/database'

export interface CardTerms {
  statementDay: number
  dueDay: number
}

export interface StatementCycle {
  /** Mês de competência da fatura, sempre no dia 1. */
  month: Date
  /** Primeiro dia coberto pela fatura: o dia seguinte ao fechamento anterior. */
  start: string
  /** Último dia coberto — igual ao fechamento. */
  end: string
  closesOn: string
  dueOn: string
  label: string
}

export interface StatementSummary {
  cycle: StatementCycle
  /** Lançamentos do cartão dentro da janela, do mais recente para o mais antigo. */
  entries: Transaction[]
  /** Compras do período — o que esta fatura cobra. */
  total: number
  /**
   * Pagamentos e estornos lançados dentro da janela, somados à parte. Abater
   * do total daria um número enganoso: o pagamento que cai em 04/08 quita a
   * fatura de JULHO, e descontá-lo faria a fatura de agosto parecer menor do
   * que as compras que ela de fato cobra.
   */
  credits: number
  /** Só o que a data garante. Se foi paga ou não, o saldo do cartão é que diz. */
  status: 'open' | 'closed'
}

/** Dia do mês existente: dia 31 em fevereiro vira o dia 28 (ou 29). */
function dayIn(month: Date, day: number): Date {
  const last = endOfMonth(month).getDate()
  return new Date(month.getFullYear(), month.getMonth(), Math.min(day, last))
}

export function isCreditCard(account: Account): boolean {
  return account.kind === 'credit_card'
}

/** Null enquanto o cartão não tem fechamento e vencimento configurados. */
export function cardTerms(account: Account): CardTerms | null {
  if (!isCreditCard(account)) return null
  if (account.statement_day == null || account.due_day == null) return null
  return { statementDay: account.statement_day, dueDay: account.due_day }
}

/**
 * A fatura da competência M fecha no dia do fechamento de M e cobre desde o dia
 * seguinte ao fechamento de M-1. O vencimento cai no mês seguinte quando o dia
 * do vencimento não passa do dia do fechamento — fecha 28, vence 5 é fevereiro;
 * fecha 1, vence 10 é o mesmo mês.
 */
export function statementCycle(terms: CardTerms, month: Date): StatementCycle {
  const base = startOfMonth(month)
  const closes = dayIn(base, terms.statementDay)

  const previousCloses = dayIn(addMonths(base, -1), terms.statementDay)
  const start = new Date(previousCloses)
  start.setDate(start.getDate() + 1)

  const dueMonth = terms.dueDay > terms.statementDay ? base : addMonths(base, 1)

  return {
    month: base,
    start: toDateOnly(start),
    end: toDateOnly(closes),
    closesOn: toDateOnly(closes),
    dueOn: toDateOnly(dayIn(dueMonth, terms.dueDay)),
    label: formatMonthLabel(base),
  }
}

export function shiftCycle(terms: CardTerms, cycle: StatementCycle, months: number): StatementCycle {
  return statementCycle(terms, addMonths(cycle.month, months))
}

/** A fatura em que uma compra cai: depois do fechamento, entra na seguinte. */
export function cycleOfPurchase(terms: CardTerms, occurredOn: string): StatementCycle {
  const candidate = statementCycle(terms, parseDateOnly(occurredOn))
  if (occurredOn > candidate.end) return shiftCycle(terms, candidate, 1)
  return candidate
}

/**
 * As datas das N parcelas de uma compra. Cada parcela precisa cair numa fatura
 * diferente, e é por isso que a data não é só "mesmo dia, mês seguinte": uma
 * compra em 31/01 num cartão que fecha dia 28 já está na fatura de fevereiro, e
 * a segunda parcela em 28/02 cairia na mesma fatura. Quando a data natural sai
 * da janela da fatura de destino, ela é puxada para dentro.
 *
 * Sem fechamento configurado não há faturas: as parcelas apenas caminham de mês
 * em mês a partir da compra.
 */
export function installmentDates(
  terms: CardTerms | null,
  purchasedOn: string,
  count: number
): string[] {
  const purchase = parseDateOnly(purchasedOn)
  const day = purchase.getDate()
  const naturalDate = (index: number) =>
    toDateOnly(dayIn(addMonths(startOfMonth(purchase), index), day))

  if (!terms) {
    return Array.from({ length: count }, (_, index) => naturalDate(index))
  }

  const first = cycleOfPurchase(terms, purchasedOn)
  return Array.from({ length: count }, (_, index) => {
    if (index === 0) return purchasedOn
    const cycle = shiftCycle(terms, first, index)
    const natural = naturalDate(index)
    if (natural < cycle.start) return cycle.start
    if (natural > cycle.end) return cycle.end
    return natural
  })
}

/** Saldo do cartão pela mesma conta de qualquer outra conta: inicial ± lançamentos. */
export function cardBalance(account: Account, rows: Transaction[]): number {
  return rows.reduce(
    (total, row) => total + (row.type === 'income' ? 1 : -1) * Number(row.amount),
    Number(account.opening_balance)
  )
}

export interface CardUsage {
  /** Quanto se deve hoje. Positivo é dívida; zero quando o cartão está limpo. */
  debt: number
  limit: number
  available: number
  /** Fração do limite comprometida, 0–1. Null quando não há limite definido. */
  ratio: number | null
}

export function cardUsage(account: Account, rows: Transaction[]): CardUsage {
  const debt = Math.max(-cardBalance(account, rows), 0)
  const limit = Number(account.credit_limit)
  return {
    debt,
    limit,
    available: limit > 0 ? limit - debt : 0,
    ratio: limit > 0 ? debt / limit : null,
  }
}

export function summarizeStatement(
  cycle: StatementCycle,
  rows: Transaction[],
  today: string
): StatementSummary {
  const entries = rows
    .filter((row) => row.occurred_on >= cycle.start && row.occurred_on <= cycle.end)
    .sort((a, b) => (a.occurred_on < b.occurred_on ? 1 : a.occurred_on > b.occurred_on ? -1 : 0))

  const sum = (type: Transaction['type']) =>
    entries
      .filter((row) => row.type === type)
      .reduce((running, row) => running + Number(row.amount), 0)

  return {
    cycle,
    entries,
    total: sum('expense'),
    credits: sum('income'),
    status: today <= cycle.end ? 'open' : 'closed',
  }
}
