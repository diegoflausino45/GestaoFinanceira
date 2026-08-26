import { useEffect, useMemo, useState } from 'react'
import { ArrowLeftRight, Download, Pencil, Plus, Receipt, Search, Trash2 } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useData } from '../context/DataContext'
import { useToast } from '../context/ToastContext'
import { PAGE_SIZE, useTransactions } from '../hooks/useTransactions'
import type { TransactionFilters } from '../hooks/useTransactions'
import { Button, IconButton } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { SelectInput, TextInput } from '../components/ui/Field'
import { Badge, EmptyState, ErrorNotice, Skeleton } from '../components/ui/Feedback'
import { PageHeader } from '../components/ui/PageHeader'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { TransactionForm } from '../components/TransactionForm'
import { downloadCsv } from '../lib/csv'
import { formatCurrency, formatDate, monthRange, startOfMonth } from '../lib/format'
import { categoryIcon } from '../lib/icons'
import type { Transaction } from '../types/database'

function initialFilters(): TransactionFilters {
  const { start, end } = monthRange(startOfMonth(new Date()))
  return { start, end, type: 'all', categoryId: 'all', accountId: 'all', search: '' }
}

export function Transactions() {
  const { categories, accounts, categoryById, accountById } = useData()
  const { toast } = useToast()

  const [filters, setFilters] = useState<TransactionFilters>(initialFilters)
  const [searchDraft, setSearchDraft] = useState('')
  const [page, setPage] = useState(0)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Transaction | null>(null)
  const [pendingDelete, setPendingDelete] = useState<Transaction | null>(null)

  // Debounced so a query does not fire on every keystroke.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setFilters((current) => (current.search === searchDraft ? current : { ...current, search: searchDraft }))
      setPage(0)
    }, 350)
    return () => window.clearTimeout(timer)
  }, [searchDraft])

  const { transactions, total, loading, error, refresh } = useTransactions(filters, page)

  const totals = useMemo(() => {
    // As duas pernas de uma transferência se anulam; somá-las inflaria os dois
    // lados sem mudar o saldo. Elas continuam listadas, só não entram na conta.
    const ledger = transactions.filter((t) => t.transfer_group === null)
    const income = ledger
      .filter((t) => t.type === 'income')
      .reduce((sum, t) => sum + Number(t.amount), 0)
    const expense = ledger
      .filter((t) => t.type === 'expense')
      .reduce((sum, t) => sum + Number(t.amount), 0)
    return { income, expense }
  }, [transactions])

  function patchFilters(changes: Partial<TransactionFilters>) {
    setFilters((current) => ({ ...current, ...changes }))
    setPage(0)
  }

  async function handleDelete() {
    if (!pendingDelete) return
    const { error } = await supabase.from('transactions').delete().eq('id', pendingDelete.id)
    if (error) {
      toast(error.message, 'error')
    } else {
      toast('Transação excluída.')
      refresh()
    }
    setPendingDelete(null)
  }

  async function handleExport() {
    // Export the whole filtered set, not just the visible page.
    let query = supabase
      .from('transactions')
      .select('*')
      .gte('occurred_on', filters.start)
      .lte('occurred_on', filters.end)

    if (filters.type !== 'all') query = query.eq('type', filters.type)
    if (filters.categoryId !== 'all') query = query.eq('category_id', filters.categoryId)
    if (filters.accountId !== 'all') query = query.eq('account_id', filters.accountId)

    const { data, error } = await query.order('occurred_on', { ascending: false })

    if (error) {
      toast(error.message, 'error')
      return
    }
    if (!data?.length) {
      toast('Nada para exportar neste filtro.', 'info')
      return
    }

    downloadCsv(
      `transacoes-${filters.start}-a-${filters.end}.csv`,
      ['Data', 'Tipo', 'Descrição', 'Parcela', 'Categoria', 'Conta', 'Valor', 'Observações'],
      data.map((tx) => [
        formatDate(tx.occurred_on),
        tx.transfer_group ? 'Transferência' : tx.type === 'income' ? 'Receita' : 'Despesa',
        tx.description,
        tx.installment_total ? `${tx.installment_no}/${tx.installment_total}` : '',
        categoryById(tx.category_id)?.name ?? '',
        accountById(tx.account_id)?.name ?? '',
        Number(tx.amount).toFixed(2).replace('.', ','),
        tx.notes,
      ])
    )
    toast(`${data.length} transações exportadas.`)
  }

  const lastPage = Math.max(Math.ceil(total / PAGE_SIZE) - 1, 0)

  return (
    <>
      <PageHeader title="Transações" description={`${total} no período selecionado.`}>
        <Button variant="secondary" onClick={handleExport}>
          <Download className="size-4" />
          Exportar
        </Button>
        <Button
          onClick={() => {
            setEditing(null)
            setFormOpen(true)
          }}
        >
          <Plus className="size-4" />
          Nova
        </Button>
      </PageHeader>

      <Card className="mb-4 p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-6">
          <div className="relative xl:col-span-2">
            <Search
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3"
            />
            <TextInput
              value={searchDraft}
              onChange={(e) => setSearchDraft(e.target.value)}
              placeholder="Buscar descrição ou observação"
              aria-label="Buscar"
              className="pl-9"
            />
          </div>
          <TextInput
            type="date"
            aria-label="Data inicial"
            value={filters.start}
            onChange={(e) => patchFilters({ start: e.target.value })}
          />
          <TextInput
            type="date"
            aria-label="Data final"
            value={filters.end}
            onChange={(e) => patchFilters({ end: e.target.value })}
          />
          <SelectInput
            aria-label="Tipo"
            value={filters.type}
            onChange={(e) => patchFilters({ type: e.target.value as TransactionFilters['type'] })}
          >
            <option value="all">Todos os tipos</option>
            <option value="income">Receitas</option>
            <option value="expense">Despesas</option>
          </SelectInput>
          <SelectInput
            aria-label="Categoria"
            value={filters.categoryId}
            onChange={(e) => patchFilters({ categoryId: e.target.value })}
          >
            <option value="all">Todas as categorias</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </SelectInput>
        </div>

        {accounts.length > 0 && (
          <div className="mt-3 grid grid-cols-1 sm:max-w-xs">
            <SelectInput
              aria-label="Conta"
              value={filters.accountId}
              onChange={(e) => patchFilters({ accountId: e.target.value })}
            >
              <option value="all">Todas as contas</option>
              {accounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.name}
                </option>
              ))}
            </SelectInput>
          </div>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-line pt-3 text-xs">
          <span className="text-ink-3">Nesta página:</span>
          <span className="tabular text-income-ink">+ {formatCurrency(totals.income)}</span>
          <span className="tabular text-expense-ink">− {formatCurrency(totals.expense)}</span>
          <button
            onClick={() => {
              setFilters(initialFilters())
              setSearchDraft('')
              setPage(0)
            }}
            className="ml-auto font-medium text-brand-ink hover:underline"
          >
            Limpar filtros
          </button>
        </div>
      </Card>

      {error && (
        <div className="mb-4">
          <ErrorNotice message={error} />
        </div>
      )}

      <Card>
        {loading ? (
          <div className="flex flex-col gap-3 p-5">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : transactions.length === 0 ? (
          <EmptyState
            icon={Receipt}
            title="Nenhuma transação"
            description="Ajuste os filtros ou registre um novo lançamento."
            action={
              <Button
                onClick={() => {
                  setEditing(null)
                  setFormOpen(true)
                }}
              >
                <Plus className="size-4" />
                Nova transação
              </Button>
            }
          />
        ) : (
          <ul className="divide-y divide-line">
            {transactions.map((tx) => {
              const category = categoryById(tx.category_id)
              const account = accountById(tx.account_id)
              const isTransfer = tx.transfer_group !== null
              const Icon = isTransfer ? ArrowLeftRight : categoryIcon(category?.icon ?? 'tag')
              const isIncome = tx.type === 'income'
              return (
                <li key={tx.id} className="group flex items-center gap-3 px-4 py-3 sm:px-5">
                  <span
                    className="flex size-9 shrink-0 items-center justify-center rounded-lg"
                    style={{ backgroundColor: `${isTransfer ? '#767570' : (category?.color ?? '#767570')}1f` }}
                  >
                    <Icon
                      aria-hidden
                      className="size-4"
                      style={{ color: isTransfer ? '#767570' : (category?.color ?? '#767570') }}
                    />
                  </span>

                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm text-ink">
                        {tx.description || category?.name || 'Sem descrição'}
                      </span>
                      {tx.installment_total && (
                        <Badge tone="neutral">
                          {tx.installment_no}/{tx.installment_total}
                        </Badge>
                      )}
                      {isTransfer && <Badge tone="neutral">Transferência</Badge>}
                    </p>
                    <p className="truncate text-xs text-ink-3">
                      {formatDate(tx.occurred_on)}
                      {category ? ` · ${category.name}` : ''}
                      {account ? ` · ${account.name}` : ''}
                    </p>
                  </div>

                  <span
                    className={`tabular shrink-0 text-sm font-medium ${
                      isTransfer ? 'text-ink-2' : isIncome ? 'text-income-ink' : 'text-expense-ink'
                    }`}
                  >
                    {isTransfer ? '' : isIncome ? '+ ' : '− '}
                    {formatCurrency(Number(tx.amount))}
                  </span>

                  <span className="flex shrink-0 gap-0.5 opacity-0 transition-opacity duration-150 group-hover:opacity-100 focus-within:opacity-100">
                    <IconButton
                      label="Editar"
                      onClick={() => {
                        setEditing(tx)
                        setFormOpen(true)
                      }}
                    >
                      <Pencil className="size-4" />
                    </IconButton>
                    <IconButton label="Excluir" onClick={() => setPendingDelete(tx)}>
                      <Trash2 className="size-4" />
                    </IconButton>
                  </span>
                </li>
              )
            })}
          </ul>
        )}

        {total > PAGE_SIZE && (
          <div className="flex items-center justify-between gap-3 border-t border-line px-5 py-3">
            <span className="text-xs text-ink-3">
              Página {page + 1} de {lastPage + 1}
            </span>
            <span className="flex gap-2">
              <Button
                size="sm"
                variant="secondary"
                disabled={page === 0}
                onClick={() => setPage((p) => Math.max(p - 1, 0))}
              >
                Anterior
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={page >= lastPage}
                onClick={() => setPage((p) => Math.min(p + 1, lastPage))}
              >
                Próxima
              </Button>
            </span>
          </div>
        )}
      </Card>

      <TransactionForm
        open={formOpen}
        editing={editing}
        onClose={() => setFormOpen(false)}
        onSaved={refresh}
      />

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Excluir transação"
        message={
          pendingDelete
            ? `"${pendingDelete.description || 'Sem descrição'}" de ${formatCurrency(Number(pendingDelete.amount))} será removida permanentemente.`
            : ''
        }
        onConfirm={handleDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </>
  )
}
