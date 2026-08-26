import { addMonths, occurrenceDate, parseDateOnly, startOfMonth } from './format'
import type { Loan, Transaction } from '../types/database'

export interface ScheduleRow {
  /** 1..n — a parcela 0 é o desembolso e não faz parte do cronograma. */
  number: number
  dueDate: string
  amount: number
  interest: number
  principal: number
  /** Saldo devedor depois de pagar esta parcela. */
  balanceAfter: number
}

type Terms = Pick<
  Loan,
  'principal' | 'interest_rate' | 'installments' | 'first_due_date' | 'amortization'
>

/**
 * Parcela da Tabela Price: PMT = PV · i / (1 − (1+i)^−n). Sem juros a conta
 * degenera numa divisão — e a fórmula dividiria por zero, então o caso é
 * tratado à parte.
 */
export function priceInstallment(principal: number, monthlyRate: number, count: number): number {
  if (count <= 0) return 0
  if (monthlyRate <= 0) return principal / count
  return (principal * monthlyRate) / (1 - Math.pow(1 + monthlyRate, -count))
}

/**
 * O cronograma inteiro, derivado dos termos — nada disso fica no banco.
 *
 * A conta roda em centavos inteiros: em ponto flutuante a soma das parcelas
 * erra o total por alguns centavos, e num contrato isso é diferença que o
 * usuário enxerga. A última parcela absorve o resíduo, então a soma das
 * amortizações fecha exatamente com o principal.
 */
export function buildSchedule(loan: Terms): ScheduleRow[] {
  const total = Math.round(Number(loan.principal) * 100)
  const rate = Number(loan.interest_rate) / 100
  const count = Number(loan.installments)
  if (!Number.isFinite(total) || total <= 0 || count <= 0) return []

  const firstDue = parseDateOnly(loan.first_due_date)
  const dueDay = firstDue.getDate()
  const firstMonth = startOfMonth(firstDue)

  const fixedPayment = Math.round(priceInstallment(total, rate, count))
  const fixedAmortization = Math.round(total / count)

  const rows: ScheduleRow[] = []
  let balance = total

  for (let number = 1; number <= count; number++) {
    const interest = Math.round(balance * rate)
    const last = number === count

    let principal: number
    if (last) {
      principal = balance
    } else if (loan.amortization === 'sac') {
      principal = fixedAmortization
    } else {
      principal = fixedPayment - interest
    }

    // Juros maiores que a parcela fariam o saldo crescer para sempre; a trava
    // mantém o cronograma finito mesmo com uma taxa absurda digitada por engano.
    if (principal < 0) principal = 0

    balance -= principal

    rows.push({
      number,
      dueDate: occurrenceDate(addMonths(firstMonth, number - 1), dueDay),
      amount: (principal + interest) / 100,
      interest: interest / 100,
      principal: principal / 100,
      balanceAfter: Math.max(balance, 0) / 100,
    })
  }

  return rows
}

export interface LoanSummary {
  schedule: ScheduleRow[]
  /** Soma de todas as parcelas: principal + juros. */
  totalPayable: number
  totalInterest: number
  paidCount: number
  /** Quanto já foi efetivamente lançado — o valor das transações, não do plano. */
  paidAmount: number
  /** Principal ainda devido. */
  outstanding: number
  /** Soma das parcelas que ainda faltam, pelo plano. */
  remainingAmount: number
  next: ScheduleRow | null
  overdue: ScheduleRow[]
  settled: boolean
  /** O principal já entrou (ou saiu) da conta? */
  disbursed: boolean
}

/**
 * `postings` mapeia o número da parcela para a transação lançada — 0 é o
 * desembolso do principal, 1..n são as parcelas.
 */
export function summarizeLoan(
  loan: Terms,
  postings: Map<number, Transaction>,
  today: string
): LoanSummary {
  const schedule = buildSchedule(loan)

  const totalPayable = schedule.reduce((sum, row) => sum + row.amount, 0)
  const totalInterest = schedule.reduce((sum, row) => sum + row.interest, 0)

  const paidRows = schedule.filter((row) => postings.has(row.number))
  const openRows = schedule.filter((row) => !postings.has(row.number))

  const paidAmount = paidRows.reduce(
    (sum, row) => sum + Number(postings.get(row.number)?.amount ?? row.amount),
    0
  )
  // Pelo principal amortizado, não pelo saldo da última parcela paga: quem paga
  // fora de ordem continua vendo o saldo devedor certo.
  const amortized = paidRows.reduce((sum, row) => sum + row.principal, 0)

  return {
    schedule,
    totalPayable,
    totalInterest,
    paidCount: paidRows.length,
    paidAmount,
    outstanding: Math.max(Number(loan.principal) - amortized, 0),
    remainingAmount: openRows.reduce((sum, row) => sum + row.amount, 0),
    next: openRows[0] ?? null,
    overdue: openRows.filter((row) => row.dueDate < today),
    settled: schedule.length > 0 && openRows.length === 0,
    disbursed: postings.has(0),
  }
}

/** O desembolso entra na conta de quem pegou emprestado e sai de quem emprestou. */
export function disbursementType(direction: Loan['direction']): 'income' | 'expense' {
  return direction === 'borrowed' ? 'income' : 'expense'
}

/** As parcelas seguem o caminho inverso do desembolso. */
export function installmentType(direction: Loan['direction']): 'income' | 'expense' {
  return direction === 'borrowed' ? 'expense' : 'income'
}
