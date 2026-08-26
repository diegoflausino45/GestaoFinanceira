import { useEffect, useState } from 'react'
import { Pencil, Plus, Trash2, Wallet } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useData } from '../context/DataContext'
import { useToast } from '../context/ToastContext'
import { Button, IconButton } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { EmptyState, ErrorNotice, Skeleton } from '../components/ui/Feedback'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { PageHeader } from '../components/ui/PageHeader'
import { AccountForm } from '../components/AccountForm'
import { ACCOUNT_KINDS } from '../lib/icons'
import { formatCurrency } from '../lib/format'
import { cn } from '../lib/cn'
import type { Account } from '../types/database'

export function Accounts() {
  const { accounts, loading, error, refresh } = useData()
  const { toast } = useToast()

  const [balances, setBalances] = useState<Record<string, number>>({})
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Account | null>(null)
  const [pendingDelete, setPendingDelete] = useState<Account | null>(null)

  // Current balance = opening balance ± every transaction booked to the account.
  useEffect(() => {
    if (accounts.length === 0) {
      setBalances({})
      return
    }
    let cancelled = false
    supabase
      .from('transactions')
      .select('account_id,type,amount')
      .not('account_id', 'is', null)
      .then(({ data }) => {
        if (cancelled || !data) return
        const totals: Record<string, number> = {}
        for (const row of data) {
          if (!row.account_id) continue
          const delta = row.type === 'income' ? Number(row.amount) : -Number(row.amount)
          totals[row.account_id] = (totals[row.account_id] ?? 0) + delta
        }
        setBalances(totals)
      })
    return () => {
      cancelled = true
    }
  }, [accounts])

  async function handleDelete() {
    if (!pendingDelete) return
    const { error: failure } = await supabase.from('accounts').delete().eq('id', pendingDelete.id)
    if (failure) {
      toast(failure.message, 'error')
    } else {
      toast('Conta excluída.')
      refresh()
    }
    setPendingDelete(null)
  }

  const totalBalance = accounts.reduce(
    (sum, account) => sum + Number(account.opening_balance) + (balances[account.id] ?? 0),
    0
  )

  return (
    <>
      <PageHeader
        title="Contas"
        description={
          accounts.length > 0
            ? `Patrimônio total: ${formatCurrency(totalBalance)}`
            : 'Onde seu dinheiro fica.'
        }
      >
        <Button
          onClick={() => {
            setEditing(null)
            setFormOpen(true)
          }}
        >
          <Plus className="size-4" />
          Nova conta
        </Button>
      </PageHeader>

      {error && (
        <div className="mb-4">
          <ErrorNotice message={error} />
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
      ) : accounts.length === 0 ? (
        <Card>
          <EmptyState
            icon={Wallet}
            title="Nenhuma conta"
            description="Cadastre suas contas para acompanhar o saldo de cada uma separadamente."
            action={
              <Button
                onClick={() => {
                  setEditing(null)
                  setFormOpen(true)
                }}
              >
                <Plus className="size-4" />
                Nova conta
              </Button>
            }
          />
        </Card>
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {accounts.map((account) => {
            const { label, icon: Icon } = ACCOUNT_KINDS[account.kind]
            const balance = Number(account.opening_balance) + (balances[account.id] ?? 0)
            const isCard = account.kind === 'credit_card'
            const limit = Number(account.credit_limit)

            return (
              <li
                key={account.id}
                className="group rounded-xl border border-line bg-surface p-4 shadow-[var(--shadow-card)]"
              >
                <div className="mb-3 flex items-start gap-3">
                  <span
                    className="flex size-10 shrink-0 items-center justify-center rounded-lg"
                    style={{ backgroundColor: `${account.color}1f` }}
                  >
                    <Icon aria-hidden className="size-5" style={{ color: account.color }} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-ink">
                      {account.name}
                    </span>
                    <span className="block text-xs text-ink-3">{label}</span>
                  </span>
                  <span className="flex shrink-0 gap-0.5 opacity-0 transition-opacity duration-150 group-hover:opacity-100 focus-within:opacity-100">
                    <IconButton
                      label="Editar"
                      onClick={() => {
                        setEditing(account)
                        setFormOpen(true)
                      }}
                    >
                      <Pencil className="size-4" />
                    </IconButton>
                    <IconButton label="Excluir" onClick={() => setPendingDelete(account)}>
                      <Trash2 className="size-4" />
                    </IconButton>
                  </span>
                </div>

                <p
                  className={cn(
                    'tabular text-xl font-semibold tracking-tight',
                    balance < 0 ? 'text-expense-ink' : 'text-ink'
                  )}
                >
                  {formatCurrency(balance)}
                </p>

                {/* Num cartão o saldo é dívida; o que interessa é o quanto sobra do limite. */}
                {isCard && limit > 0 ? (
                  <p className="mt-0.5 text-xs text-ink-3">
                    <span className="tabular">
                      {formatCurrency(Math.max(limit + Math.min(balance, 0), 0))}
                    </span>{' '}
                    disponíveis de <span className="tabular">{formatCurrency(limit)}</span>
                  </p>
                ) : (
                  <p className="mt-0.5 text-xs text-ink-3">
                    {isCard ? 'Dívida inicial' : 'Saldo inicial'}{' '}
                    <span className="tabular">
                      {formatCurrency(
                        isCard
                          ? -Number(account.opening_balance)
                          : Number(account.opening_balance)
                      )}
                    </span>
                  </p>
                )}
              </li>
            )
          })}
        </ul>
      )}

      <AccountForm
        open={formOpen}
        editing={editing}
        onClose={() => setFormOpen(false)}
        onSaved={refresh}
      />

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Excluir conta"
        message={
          pendingDelete
            ? `"${pendingDelete.name}" será removida. As transações dessa conta continuam existindo, mas ficam sem conta.`
            : ''
        }
        onConfirm={handleDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </>
  )
}
