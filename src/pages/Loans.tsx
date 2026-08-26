import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  HandCoins,
  Pencil,
  Plus,
  Trash2,
  TriangleAlert,
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useData } from '../context/DataContext'
import { useToast } from '../context/ToastContext'
import { Button, IconButton } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Badge, EmptyState, ErrorNotice, Skeleton } from '../components/ui/Feedback'
import { PageHeader } from '../components/ui/PageHeader'
import { Modal } from '../components/ui/Modal'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { LoanForm } from '../components/LoanForm'
import { disbursementType, installmentType, summarizeLoan } from '../lib/loans'
import type { LoanSummary, ScheduleRow } from '../lib/loans'
import { formatCurrency, formatDate, formatPercent, todayISO } from '../lib/format'
import { cn } from '../lib/cn'
import type { Loan, Transaction } from '../types/database'

export function Loans() {
  const { accountById, refresh: refreshData } = useData()
  const { toast } = useToast()

  const [loans, setLoans] = useState<Loan[]>([])
  const [postings, setPostings] = useState<Transaction[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Loan | null>(null)
  const [detailId, setDetailId] = useState<string | null>(null)
  const [pendingDelete, setPendingDelete] = useState<Loan | null>(null)
  const [posting, setPosting] = useState(false)

  const refresh = useCallback(async () => {
    setLoading(true)
    const [loanRes, txRes] = await Promise.all([
      supabase.from('loans').select('*').order('created_at', { ascending: false }),
      supabase.from('transactions').select('*').not('loan_id', 'is', null),
    ])
    setError(loanRes.error?.message ?? txRes.error?.message ?? null)
    setLoans(loanRes.data ?? [])
    setPostings(txRes.data ?? [])
    setLoading(false)
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  // loan_id -> (número da parcela -> transação). O 0 é o desembolso.
  const postingsByLoan = useMemo(() => {
    const map = new Map<string, Map<number, Transaction>>()
    for (const row of postings) {
      if (!row.loan_id || row.loan_installment_no == null) continue
      const inner = map.get(row.loan_id) ?? new Map<number, Transaction>()
      inner.set(row.loan_installment_no, row)
      map.set(row.loan_id, inner)
    }
    return map
  }, [postings])

  const today = todayISO()
  const summaries = useMemo(() => {
    const map = new Map<string, LoanSummary>()
    for (const loan of loans) {
      map.set(loan.id, summarizeLoan(loan, postingsByLoan.get(loan.id) ?? new Map(), today))
    }
    return map
  }, [loans, postingsByLoan, today])

  const totals = useMemo(() => {
    let owed = 0
    let receivable = 0
    let overdueCount = 0
    let overdueAmount = 0
    for (const loan of loans) {
      const summary = summaries.get(loan.id)
      if (!summary || loan.archived) continue
      if (loan.direction === 'borrowed') owed += summary.outstanding
      else receivable += summary.outstanding
      overdueCount += summary.overdue.length
      overdueAmount += summary.overdue.reduce((sum, row) => sum + row.amount, 0)
    }
    return { owed, receivable, overdueCount, overdueAmount }
  }, [loans, summaries])

  async function postRow(loan: Loan, number: number, amount: number, occurredOn: string) {
    setPosting(true)
    const isDisbursement = number === 0
    const { error: failure } = await supabase.from('transactions').insert({
      loan_id: loan.id,
      loan_installment_no: number,
      type: isDisbursement ? disbursementType(loan.direction) : installmentType(loan.direction),
      amount,
      description: isDisbursement
        ? `${loan.name} · entrada`
        : `${loan.name} · parcela ${number}/${loan.installments}`,
      category_id: isDisbursement ? null : loan.category_id,
      account_id: loan.account_id,
      occurred_on: occurredOn,
    })
    setPosting(false)

    if (failure) {
      toast(
        failure.code === '23505'
          ? isDisbursement
            ? 'A entrada já foi lançada.'
            : 'Essa parcela já foi lançada.'
          : failure.message,
        'error'
      )
    } else {
      toast(isDisbursement ? 'Entrada lançada.' : `Parcela ${number} lançada.`)
    }
    refresh()
  }

  async function handleDelete() {
    if (!pendingDelete) return
    const { error: failure } = await supabase.from('loans').delete().eq('id', pendingDelete.id)
    if (failure) toast(failure.message, 'error')
    else toast('Empréstimo excluído.')
    setPendingDelete(null)
    refresh()
  }

  const detail = loans.find((loan) => loan.id === detailId) ?? null
  const detailSummary = detail ? summaries.get(detail.id) : null

  return (
    <>
      <PageHeader title="Empréstimos" description="Parcelas, juros e quanto ainda falta.">
        <Button
          onClick={() => {
            setEditing(null)
            setFormOpen(true)
          }}
        >
          <Plus className="size-4" />
          Novo empréstimo
        </Button>
      </PageHeader>

      {error && (
        <div className="mb-4">
          <ErrorNotice message={error} />
        </div>
      )}

      {loans.length > 0 && (
        <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <SummaryTile label="Ainda devo" value={totals.owed} icon={ArrowUpRight} tone="expense" />
          <SummaryTile
            label="Tenho a receber"
            value={totals.receivable}
            icon={ArrowDownLeft}
            tone="income"
          />
          <SummaryTile
            label="Parcelas em atraso"
            value={totals.overdueAmount}
            icon={TriangleAlert}
            tone={totals.overdueCount > 0 ? 'expense' : 'neutral'}
            caption={
              totals.overdueCount === 0
                ? 'Nada atrasado'
                : `${totals.overdueCount} ${totals.overdueCount === 1 ? 'parcela vencida' : 'parcelas vencidas'}`
            }
          />
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {Array.from({ length: 2 }).map((_, index) => (
            <Skeleton key={index} className="h-44 w-full" />
          ))}
        </div>
      ) : loans.length === 0 ? (
        <Card>
          <EmptyState
            icon={HandCoins}
            title="Nenhum empréstimo"
            description="Cadastre um empréstimo para acompanhar as parcelas, os juros e o saldo devedor."
            action={
              <Button
                onClick={() => {
                  setEditing(null)
                  setFormOpen(true)
                }}
              >
                <Plus className="size-4" />
                Novo empréstimo
              </Button>
            }
          />
        </Card>
      ) : (
        <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {loans.map((loan) => {
            const summary = summaries.get(loan.id)
            if (!summary) return null
            return (
              <li key={loan.id}>
                <LoanCard
                  loan={loan}
                  summary={summary}
                  accountName={accountById(loan.account_id)?.name}
                  onOpen={() => setDetailId(loan.id)}
                  onEdit={() => {
                    setEditing(loan)
                    setFormOpen(true)
                  }}
                  onDelete={() => setPendingDelete(loan)}
                />
              </li>
            )
          })}
        </ul>
      )}

      <Modal
        open={detail !== null}
        onClose={() => setDetailId(null)}
        size="lg"
        title={detail?.name ?? ''}
        description={
          detail
            ? `${detail.direction === 'borrowed' ? 'Peguei emprestado' : 'Emprestei'} · ${detail.installments}x · ${
                Number(detail.interest_rate) > 0
                  ? `${formatPercent(Number(detail.interest_rate) / 100, 2)} a.m.`
                  : 'sem juros'
              } · ${detail.amortization === 'price' ? 'Price' : 'SAC'}`
            : undefined
        }
      >
        {detail && detailSummary && (
          <LoanDetail
            loan={detail}
            summary={detailSummary}
            postings={postingsByLoan.get(detail.id) ?? new Map()}
            today={today}
            posting={posting}
            onPost={(number, amount, occurredOn) => postRow(detail, number, amount, occurredOn)}
          />
        )}
      </Modal>

      <LoanForm
        open={formOpen}
        editing={editing}
        onClose={() => setFormOpen(false)}
        onSaved={() => {
          refresh()
          refreshData()
        }}
      />

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Excluir empréstimo"
        message={
          pendingDelete
            ? `"${pendingDelete.name}" será removido. As parcelas já lançadas continuam no histórico, mas perdem o vínculo com o empréstimo.`
            : ''
        }
        onConfirm={handleDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </>
  )
}

function SummaryTile({
  label,
  value,
  icon: Icon,
  tone,
  caption,
}: {
  label: string
  value: number
  icon: typeof ArrowUpRight
  tone: 'neutral' | 'income' | 'expense'
  caption?: string
}) {
  const color =
    tone === 'income' ? 'text-income-ink' : tone === 'expense' ? 'text-expense-ink' : 'text-ink'

  return (
    <div className="rounded-xl border border-line bg-surface p-4 shadow-[var(--shadow-card)]">
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="text-xs font-medium tracking-wide text-ink-3 uppercase">{label}</span>
        <Icon aria-hidden className="size-4 text-ink-3" />
      </div>
      <p className={cn('tabular text-2xl font-semibold tracking-tight', color)}>
        {formatCurrency(value)}
      </p>
      {caption && <p className="mt-1.5 text-xs text-ink-3">{caption}</p>}
    </div>
  )
}

function LoanCard({
  loan,
  summary,
  accountName,
  onOpen,
  onEdit,
  onDelete,
}: {
  loan: Loan
  summary: LoanSummary
  accountName?: string
  onOpen: () => void
  onEdit: () => void
  onDelete: () => void
}) {
  const borrowed = loan.direction === 'borrowed'
  const progress = loan.installments > 0 ? summary.paidCount / loan.installments : 0

  return (
    <div className="group flex h-full flex-col rounded-xl border border-line bg-surface p-4 shadow-[var(--shadow-card)]">
      <div className="mb-3 flex items-start gap-3">
        <span
          className={cn(
            'flex size-10 shrink-0 items-center justify-center rounded-lg',
            borrowed ? 'bg-expense/10 text-expense-ink' : 'bg-income/10 text-income-ink'
          )}
        >
          {borrowed ? (
            <ArrowUpRight aria-hidden className="size-5" />
          ) : (
            <ArrowDownLeft aria-hidden className="size-5" />
          )}
        </span>

        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2">
            <span className="truncate text-sm font-medium text-ink">{loan.name}</span>
            {summary.settled ? (
              <Badge tone="good">
                <Check aria-hidden className="size-3" />
                Quitado
              </Badge>
            ) : summary.overdue.length > 0 ? (
              <Badge tone="crit">
                {summary.overdue.length} em atraso
              </Badge>
            ) : null}
          </p>
          <p className="truncate text-xs text-ink-3">
            {loan.counterparty || (borrowed ? 'Peguei emprestado' : 'Emprestei')}
            {accountName ? ` · ${accountName}` : ''}
          </p>
        </div>

        <span className="flex shrink-0 gap-0.5 opacity-0 transition-opacity duration-150 group-hover:opacity-100 focus-within:opacity-100">
          <IconButton label="Editar" onClick={onEdit}>
            <Pencil className="size-4" />
          </IconButton>
          <IconButton label="Excluir" onClick={onDelete}>
            <Trash2 className="size-4" />
          </IconButton>
        </span>
      </div>

      <p className="tabular text-xl font-semibold tracking-tight text-ink">
        {formatCurrency(summary.outstanding)}
      </p>
      <p className="mt-0.5 text-xs text-ink-3">
        {borrowed ? 'Saldo devedor' : 'Ainda a receber'} · de{' '}
        {formatCurrency(Number(loan.principal))} contratados
      </p>

      <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-elevated">
        <div
          className={cn('h-full rounded-full', borrowed ? 'bg-expense' : 'bg-income')}
          style={{ width: `${Math.min(progress, 1) * 100}%` }}
        />
      </div>
      <p className="mt-1.5 text-xs text-ink-3">
        {summary.paidCount} de {loan.installments} parcelas · faltam{' '}
        <span className="tabular">{formatCurrency(summary.remainingAmount)}</span>
      </p>

      <div className="mt-auto flex items-end justify-between gap-3 pt-3">
        <span className="text-xs text-ink-3">
          {summary.next ? (
            <>
              Próxima em {formatDate(summary.next.dueDate)} ·{' '}
              <span className="tabular text-ink-2">{formatCurrency(summary.next.amount)}</span>
            </>
          ) : (
            'Todas as parcelas lançadas'
          )}
        </span>
        <Button size="sm" variant="secondary" onClick={onOpen}>
          Cronograma
        </Button>
      </div>
    </div>
  )
}

function LoanDetail({
  loan,
  summary,
  postings,
  today,
  posting,
  onPost,
}: {
  loan: Loan
  summary: LoanSummary
  postings: Map<number, Transaction>
  today: string
  posting: boolean
  onPost: (number: number, amount: number, occurredOn: string) => void
}) {
  const borrowed = loan.direction === 'borrowed'
  const disbursement = postings.get(0)

  return (
    <div className="flex flex-col gap-4">
      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Figure label="Valor" value={formatCurrency(Number(loan.principal))} />
        <Figure label="Total a pagar" value={formatCurrency(summary.totalPayable)} />
        <Figure label="Juros" value={formatCurrency(summary.totalInterest)} />
        <Figure label={borrowed ? 'Saldo devedor' : 'A receber'} value={formatCurrency(summary.outstanding)} />
      </dl>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-elevated px-4 py-3">
        <span className="text-sm text-ink-2">
          {disbursement ? (
            <>
              Entrada de {formatCurrency(Number(disbursement.amount))} lançada em{' '}
              {formatDate(disbursement.occurred_on)}.
            </>
          ) : (
            <>
              A {borrowed ? 'entrada' : 'saída'} de {formatCurrency(Number(loan.principal))} ainda
              não foi lançada na conta.
            </>
          )}
        </span>
        {!disbursement && (
          <Button
            size="sm"
            variant="secondary"
            disabled={posting}
            title="Lança na data de hoje"
            onClick={() => onPost(0, Number(loan.principal), today)}
          >
            Lançar {borrowed ? 'entrada' : 'saída'}
          </Button>
        )}
      </div>

      <div className="-mx-5 overflow-x-auto px-5">
        <table className="w-full min-w-lg text-sm">
          <thead>
            <tr className="border-b border-line text-left text-xs text-ink-3">
              <th className="py-2 pr-3 font-medium">#</th>
              <th className="py-2 pr-3 font-medium">Vencimento</th>
              <th className="py-2 pr-3 text-right font-medium">Parcela</th>
              <th className="py-2 pr-3 text-right font-medium">Juros</th>
              <th className="py-2 pr-3 text-right font-medium">Amortização</th>
              <th className="py-2 pr-3 text-right font-medium">Saldo</th>
              <th className="py-2 text-right font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {summary.schedule.map((row) => (
              <ScheduleLine
                key={row.number}
                row={row}
                posted={postings.get(row.number) ?? null}
                overdue={row.dueDate < today}
                posting={posting}
                onPost={() => onPost(row.number, row.amount, row.dueDate)}
              />
            ))}
          </tbody>
        </table>
      </div>

      {loan.notes && <p className="text-xs text-ink-3">{loan.notes}</p>}
    </div>
  )
}

function ScheduleLine({
  row,
  posted,
  overdue,
  posting,
  onPost,
}: {
  row: ScheduleRow
  posted: Transaction | null
  overdue: boolean
  posting: boolean
  onPost: () => void
}) {
  return (
    <tr className={cn(posted && 'text-ink-3')}>
      <td className="py-2 pr-3 text-ink-3">{row.number}</td>
      <td className="py-2 pr-3 whitespace-nowrap">{formatDate(row.dueDate)}</td>
      <td className="tabular py-2 pr-3 text-right font-medium">{formatCurrency(row.amount)}</td>
      <td className="tabular py-2 pr-3 text-right text-ink-3">{formatCurrency(row.interest)}</td>
      <td className="tabular py-2 pr-3 text-right text-ink-3">{formatCurrency(row.principal)}</td>
      <td className="tabular py-2 pr-3 text-right text-ink-3">{formatCurrency(row.balanceAfter)}</td>
      <td className="py-2 text-right">
        {posted ? (
          <Badge tone="good">
            <Check aria-hidden className="size-3" />
            Lançada
          </Badge>
        ) : (
          <span className="flex items-center justify-end gap-2">
            {overdue && <Badge tone="crit">Vencida</Badge>}
            <Button size="sm" variant="secondary" disabled={posting} onClick={onPost}>
              Lançar
            </Button>
          </span>
        )}
      </td>
    </tr>
  )
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-medium tracking-wide text-ink-3 uppercase">{label}</dt>
      <dd className="tabular mt-1 text-sm font-semibold text-ink">{value}</dd>
    </div>
  )
}
