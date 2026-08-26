import { useState } from 'react'
import {
  Check,
  CirclePause,
  CirclePlay,
  Pencil,
  Plus,
  Repeat,
  Trash2,
  Upload,
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useData } from '../context/DataContext'
import { useToast } from '../context/ToastContext'
import { useRecurring } from '../hooks/useRecurring'
import type { RecurringStatus } from '../hooks/useRecurring'
import { Button, IconButton } from '../components/ui/Button'
import { Card, CardHeader } from '../components/ui/Card'
import { Badge, EmptyState, ErrorNotice, Skeleton } from '../components/ui/Feedback'
import { MonthNav, PageHeader } from '../components/ui/PageHeader'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { RecurringForm } from '../components/RecurringForm'
import { formatCurrency, formatDateShort, startOfMonth } from '../lib/format'
import { categoryIcon } from '../lib/icons'
import type { RecurringEntry } from '../types/database'

export function Recurring() {
  const [month, setMonth] = useState(() => startOfMonth(new Date()))
  const { categoryById, accountById } = useData()
  const { toast } = useToast()

  const { items, pending, totals, loading, error, refresh } = useRecurring(month)

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<RecurringEntry | null>(null)
  const [pendingDelete, setPendingDelete] = useState<RecurringEntry | null>(null)
  const [posting, setPosting] = useState(false)

  function rowToTransaction(item: RecurringStatus) {
    return {
      recurring_id: item.entry.id,
      type: item.entry.type,
      amount: Number(item.entry.amount),
      description: item.entry.description,
      category_id: item.entry.category_id,
      account_id: item.entry.account_id,
      occurred_on: item.occursOn,
      notes: item.entry.notes,
    }
  }

  async function postOne(item: RecurringStatus) {
    setPosting(true)
    const { error } = await supabase.from('transactions').insert(rowToTransaction(item))
    setPosting(false)

    if (error) {
      toast(
        error.code === '23505' ? 'Esse lançamento já foi feito neste mês.' : error.message,
        'error'
      )
    } else {
      toast(`"${item.entry.description}" lançado.`)
    }
    refresh()
  }

  async function postAll() {
    if (pending.length === 0) return
    setPosting(true)
    const { error } = await supabase.from('transactions').insert(pending.map(rowToTransaction))
    setPosting(false)

    if (error) {
      toast(error.message, 'error')
    } else {
      toast(`${pending.length} ${pending.length === 1 ? 'lançamento feito' : 'lançamentos feitos'}.`)
    }
    refresh()
  }

  async function toggleActive(entry: RecurringEntry) {
    const { error } = await supabase
      .from('recurring_entries')
      .update({ active: !entry.active })
      .eq('id', entry.id)

    if (error) toast(error.message, 'error')
    else toast(entry.active ? 'Lançamento pausado.' : 'Lançamento reativado.')
    refresh()
  }

  async function handleDelete() {
    if (!pendingDelete) return
    const { error } = await supabase.from('recurring_entries').delete().eq('id', pendingDelete.id)
    if (error) toast(error.message, 'error')
    else toast('Lançamento fixo excluído.')
    setPendingDelete(null)
    refresh()
  }

  const expected = totals.income - totals.expense

  return (
    <>
      <PageHeader
        title="Lançamentos fixos"
        description="Valores que se repetem todo mês, como aluguel e salário."
      >
        <MonthNav month={month} onChange={setMonth} />
        <Button
          onClick={() => {
            setEditing(null)
            setFormOpen(true)
          }}
        >
          <Plus className="size-4" />
          Novo fixo
        </Button>
      </PageHeader>

      {error && (
        <div className="mb-4">
          <ErrorNotice message={error} />
        </div>
      )}

      {items.length > 0 && (
        <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <SummaryTile label="Receitas fixas" value={totals.income} tone="income" />
          <SummaryTile label="Despesas fixas" value={totals.expense} tone="expense" />
          <SummaryTile label="Sobra prevista" value={expected} negative={expected < 0} />
        </div>
      )}

      {pending.length > 0 && (
        <Card className="mb-4 flex flex-wrap items-center justify-between gap-3 p-4">
          <span className="text-sm text-ink-2">
            <strong className="font-medium text-ink">
              {pending.length} {pending.length === 1 ? 'pendente' : 'pendentes'}
            </strong>{' '}
            neste mês, somando{' '}
            <span className="tabular">
              {formatCurrency(
                pending.reduce(
                  (total, item) =>
                    total +
                    (item.entry.type === 'income' ? 1 : -1) * Number(item.entry.amount),
                  0
                )
              )}
            </span>
            .
          </span>
          <Button onClick={postAll} loading={posting}>
            <Upload className="size-4" />
            Lançar todas
          </Button>
        </Card>
      )}

      <Card>
        <CardHeader title="Todos os fixos" description="Ordenados pelo dia do mês." />

        {loading ? (
          <div className="flex flex-col gap-3 p-5">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            icon={Repeat}
            title="Nenhum lançamento fixo"
            description="Cadastre aluguel, salário, ticket e o que mais se repetir todo mês."
            action={
              <Button
                onClick={() => {
                  setEditing(null)
                  setFormOpen(true)
                }}
              >
                <Plus className="size-4" />
                Novo fixo
              </Button>
            }
          />
        ) : (
          <ul className="divide-y divide-line">
            {items.map((item) => {
              const { entry } = item
              const category = categoryById(entry.category_id)
              const account = accountById(entry.account_id)
              const Icon = categoryIcon(category?.icon ?? 'tag')
              const isIncome = entry.type === 'income'

              return (
                <li key={entry.id} className="group flex items-center gap-3 px-4 py-3 sm:px-5">
                  <span
                    className="flex size-9 shrink-0 items-center justify-center rounded-lg"
                    style={{ backgroundColor: `${category?.color ?? '#767570'}1f` }}
                  >
                    <Icon
                      aria-hidden
                      className="size-4"
                      style={{ color: category?.color ?? '#767570' }}
                    />
                  </span>

                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm text-ink">{entry.description}</span>
                      <StatusBadge item={item} />
                    </p>
                    <p className="truncate text-xs text-ink-3">
                      Todo dia {entry.day_of_month} · cai em {formatDateShort(item.occursOn)}
                      {category ? ` · ${category.name}` : ''}
                      {account ? ` · ${account.name}` : ''}
                    </p>
                  </div>

                  <span
                    className={`tabular shrink-0 text-sm font-medium ${
                      isIncome ? 'text-income-ink' : 'text-expense-ink'
                    }`}
                  >
                    {isIncome ? '+' : '−'} {formatCurrency(Number(entry.amount))}
                  </span>

                  <span className="flex shrink-0 items-center gap-0.5">
                    {item.due && !item.posted && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => postOne(item)}
                        disabled={posting}
                      >
                        Lançar
                      </Button>
                    )}
                    <span className="flex gap-0.5 opacity-0 transition-opacity duration-150 group-hover:opacity-100 focus-within:opacity-100">
                      <IconButton
                        label={entry.active ? 'Pausar' : 'Reativar'}
                        onClick={() => toggleActive(entry)}
                      >
                        {entry.active ? (
                          <CirclePause className="size-4" />
                        ) : (
                          <CirclePlay className="size-4" />
                        )}
                      </IconButton>
                      <IconButton
                        label="Editar"
                        onClick={() => {
                          setEditing(entry)
                          setFormOpen(true)
                        }}
                      >
                        <Pencil className="size-4" />
                      </IconButton>
                      <IconButton label="Excluir" onClick={() => setPendingDelete(entry)}>
                        <Trash2 className="size-4" />
                      </IconButton>
                    </span>
                  </span>
                </li>
              )
            })}
          </ul>
        )}
      </Card>

      <RecurringForm
        open={formOpen}
        editing={editing}
        onClose={() => setFormOpen(false)}
        onSaved={refresh}
      />

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Excluir lançamento fixo"
        message={
          pendingDelete
            ? `"${pendingDelete.description}" deixa de se repetir. As transações já lançadas por ele continuam no histórico.`
            : ''
        }
        onConfirm={handleDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </>
  )
}

function StatusBadge({ item }: { item: RecurringStatus }) {
  if (item.posted) {
    return (
      <Badge tone="good">
        <Check aria-hidden className="size-3" />
        Lançado
      </Badge>
    )
  }
  if (!item.entry.active) {
    return (
      <Badge tone="neutral">
        <CirclePause aria-hidden className="size-3" />
        Pausado
      </Badge>
    )
  }
  if (!item.due) {
    return <Badge tone="neutral">Fora do período</Badge>
  }
  return <Badge tone="warn">Pendente</Badge>
}

function SummaryTile({
  label,
  value,
  tone = 'neutral',
  negative = false,
}: {
  label: string
  value: number
  tone?: 'neutral' | 'income' | 'expense'
  negative?: boolean
}) {
  const color =
    tone === 'income'
      ? 'text-income-ink'
      : tone === 'expense'
        ? 'text-expense-ink'
        : negative
          ? 'text-expense-ink'
          : 'text-ink'

  return (
    <div className="rounded-xl border border-line bg-surface p-4 shadow-[var(--shadow-card)]">
      <p className="text-xs font-medium tracking-wide text-ink-3 uppercase">{label}</p>
      <p className={`mt-2 text-xl font-semibold tracking-tight ${color}`}>
        {formatCurrency(value)}
      </p>
    </div>
  )
}
