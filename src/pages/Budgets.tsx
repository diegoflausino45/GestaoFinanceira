import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { PiggyBank, Plus, Trash2 } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useData } from '../context/DataContext'
import { useToast } from '../context/ToastContext'
import { Button, IconButton } from '../components/ui/Button'
import { Card, CardHeader } from '../components/ui/Card'
import { Field, SelectInput } from '../components/ui/Field'
import { CurrencyInput } from '../components/ui/CurrencyInput'
import { EmptyState, ErrorNotice, Skeleton } from '../components/ui/Feedback'
import { Modal, ModalFooter } from '../components/ui/Modal'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { MonthNav, PageHeader } from '../components/ui/PageHeader'
import { BudgetRow } from '../components/BudgetRow'
import { formatCurrency, monthRange, startOfMonth, toDateOnly } from '../lib/format'
import type { Budget, Transaction } from '../types/database'
import type { BudgetProgress } from '../hooks/useDashboard'

export function Budgets() {
  const { categories, categoryById } = useData()
  const { toast } = useToast()

  const [month, setMonth] = useState(() => startOfMonth(new Date()))
  const [budgets, setBudgets] = useState<Budget[]>([])
  const [spending, setSpending] = useState<Map<string, number>>(new Map())
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [formOpen, setFormOpen] = useState(false)
  const [categoryId, setCategoryId] = useState('')
  const [amount, setAmount] = useState<number | null>(null)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [pendingDelete, setPendingDelete] = useState<BudgetProgress | null>(null)

  const monthKey = toDateOnly(startOfMonth(month))

  const load = useCallback(async () => {
    setLoading(true)
    const { start, end } = monthRange(month)

    const [budgetRes, txRes] = await Promise.all([
      supabase.from('budgets').select('*').eq('month', monthKey),
      supabase
        .from('transactions')
        .select('category_id,amount,type')
        .eq('type', 'expense')
        .gte('occurred_on', start)
        .lte('occurred_on', end),
    ])

    setError(budgetRes.error?.message ?? txRes.error?.message ?? null)
    setBudgets(budgetRes.data ?? [])

    const totals = new Map<string, number>()
    for (const row of (txRes.data ?? []) as Pick<Transaction, 'category_id' | 'amount' | 'type'>[]) {
      if (!row.category_id) continue
      totals.set(row.category_id, (totals.get(row.category_id) ?? 0) + Number(row.amount))
    }
    setSpending(totals)
    setLoading(false)
  }, [month, monthKey])

  useEffect(() => {
    load()
  }, [load])

  const progress = useMemo<BudgetProgress[]>(
    () =>
      budgets
        .map((budget) => {
          const category = categoryById(budget.category_id)
          const spent = spending.get(budget.category_id) ?? 0
          return {
            budget,
            categoryName: category?.name ?? 'Categoria removida',
            categoryColor: category?.color ?? '#767570',
            spent,
            ratio: Number(budget.amount) > 0 ? spent / Number(budget.amount) : 0,
          }
        })
        .sort((a, b) => b.ratio - a.ratio),
    [budgets, spending, categoryById]
  )

  const totals = useMemo(
    () => ({
      planned: progress.reduce((sum, item) => sum + Number(item.budget.amount), 0),
      spent: progress.reduce((sum, item) => sum + item.spent, 0),
    }),
    [progress]
  )

  // A category can only hold one budget per month; the rest stay selectable.
  const available = categories.filter(
    (c) => c.type === 'expense' && !c.archived && !budgets.some((b) => b.category_id === c.id)
  )

  useEffect(() => {
    if (!formOpen) return
    setFormError(null)
    setCategoryId(available[0]?.id ?? '')
    setAmount(null)
    // Reading `available` here would re-run the reset on every keystroke elsewhere.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formOpen])

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!categoryId) {
      setFormError('Escolha uma categoria.')
      return
    }
    if (!amount || amount <= 0) {
      setFormError('Informe um valor maior que zero.')
      return
    }

    setSaving(true)
    setFormError(null)

    const { error } = await supabase
      .from('budgets')
      .insert({ category_id: categoryId, month: monthKey, amount })

    setSaving(false)

    if (error) {
      setFormError(
        error.code === '23505' ? 'Essa categoria já tem orçamento neste mês.' : error.message
      )
      return
    }

    toast('Orçamento definido.')
    setFormOpen(false)
    load()
  }

  async function handleDelete() {
    if (!pendingDelete) return
    const { error } = await supabase.from('budgets').delete().eq('id', pendingDelete.budget.id)
    if (error) {
      toast(error.message, 'error')
    } else {
      toast('Orçamento removido.')
      load()
    }
    setPendingDelete(null)
  }

  return (
    <>
      <PageHeader title="Orçamentos" description="Defina um teto de gastos por categoria.">
        <MonthNav month={month} onChange={setMonth} />
        <Button onClick={() => setFormOpen(true)} disabled={available.length === 0}>
          <Plus className="size-4" />
          Novo orçamento
        </Button>
      </PageHeader>

      {error && (
        <div className="mb-4">
          <ErrorNotice message={error} />
        </div>
      )}

      {progress.length > 0 && (
        <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <SummaryTile label="Planejado" value={totals.planned} />
          <SummaryTile label="Gasto" value={totals.spent} />
          <SummaryTile
            label="Disponível"
            value={totals.planned - totals.spent}
            negative={totals.spent > totals.planned}
          />
        </div>
      )}

      <Card>
        <CardHeader title="Por categoria" description="Ordenado pelo percentual consumido." />
        <div className="p-5">
          {loading ? (
            <div className="flex flex-col gap-5">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-14 w-full" />
              ))}
            </div>
          ) : progress.length === 0 ? (
            <EmptyState
              icon={PiggyBank}
              title="Nenhum orçamento neste mês"
              description="Escolha uma categoria de despesa e defina quanto pretende gastar."
              action={
                <Button onClick={() => setFormOpen(true)} disabled={available.length === 0}>
                  <Plus className="size-4" />
                  Novo orçamento
                </Button>
              }
            />
          ) : (
            <ul className="flex flex-col gap-5">
              {progress.map((item) => (
                <li key={item.budget.id}>
                  <BudgetRow
                    item={item}
                    action={
                      <IconButton label="Remover" onClick={() => setPendingDelete(item)}>
                        <Trash2 className="size-4" />
                      </IconButton>
                    }
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
      </Card>

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title="Novo orçamento">
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {formError && <ErrorNotice message={formError} />}

          <Field label="Categoria">
            {(id) => (
              <SelectInput id={id} value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                {available.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </SelectInput>
            )}
          </Field>

          <Field label="Limite mensal">
            {(id) => <CurrencyInput id={id} value={amount} onChange={setAmount} autoFocus required />}
          </Field>

          <ModalFooter>
            <Button type="button" variant="secondary" onClick={() => setFormOpen(false)} disabled={saving}>
              Cancelar
            </Button>
            <Button type="submit" loading={saving}>
              Definir
            </Button>
          </ModalFooter>
        </form>
      </Modal>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Remover orçamento"
        message={
          pendingDelete
            ? `O limite de ${pendingDelete.categoryName} será removido deste mês. As transações não são afetadas.`
            : ''
        }
        confirmLabel="Remover"
        onConfirm={handleDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </>
  )
}

function SummaryTile({
  label,
  value,
  negative = false,
}: {
  label: string
  value: number
  negative?: boolean
}) {
  return (
    <div className="rounded-xl border border-line bg-surface p-4 shadow-[var(--shadow-card)]">
      <p className="text-xs font-medium tracking-wide text-ink-3 uppercase">{label}</p>
      <p
        className={`mt-2 text-xl font-semibold tracking-tight ${
          negative ? 'text-expense-ink' : 'text-ink'
        }`}
      >
        {formatCurrency(value)}
      </p>
    </div>
  )
}
