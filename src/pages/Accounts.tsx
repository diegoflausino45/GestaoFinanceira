import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Pencil, Plus, Trash2, Wallet } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useData } from '../context/DataContext'
import { useToast } from '../context/ToastContext'
import { Button, IconButton } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Field, SelectInput, TextInput } from '../components/ui/Field'
import { CurrencyInput } from '../components/ui/CurrencyInput'
import { ColorPicker } from '../components/ui/Pickers'
import { EmptyState, ErrorNotice, Skeleton } from '../components/ui/Feedback'
import { Modal, ModalFooter } from '../components/ui/Modal'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { PageHeader } from '../components/ui/PageHeader'
import { DEFAULT_CATEGORY_COLOR } from '../lib/palette'
import { ACCOUNT_KINDS, ACCOUNT_KIND_KEYS } from '../lib/icons'
import { formatCurrency } from '../lib/format'
import type { Account, AccountKind } from '../types/database'

interface FormState {
  name: string
  kind: AccountKind
  openingBalance: number | null
  color: string
}

const EMPTY: FormState = {
  name: '',
  kind: 'checking',
  openingBalance: null,
  color: DEFAULT_CATEGORY_COLOR,
}

export function Accounts() {
  const { accounts, loading, error, refresh } = useData()
  const { toast } = useToast()

  const [balances, setBalances] = useState<Record<string, number>>({})
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Account | null>(null)
  const [form, setForm] = useState<FormState>(EMPTY)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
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

  useEffect(() => {
    if (!formOpen) return
    setFormError(null)
    setForm(
      editing
        ? {
            name: editing.name,
            kind: editing.kind,
            openingBalance: Number(editing.opening_balance),
            color: editing.color,
          }
        : EMPTY
    )
  }, [formOpen, editing])

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const name = form.name.trim()
    if (!name) {
      setFormError('Informe um nome.')
      return
    }

    setSaving(true)
    setFormError(null)

    const payload = {
      name,
      kind: form.kind,
      opening_balance: form.openingBalance ?? 0,
      color: form.color,
      archived: false,
    }
    const { error } = editing
      ? await supabase.from('accounts').update(payload).eq('id', editing.id)
      : await supabase.from('accounts').insert(payload)

    setSaving(false)

    if (error) {
      setFormError(error.message)
      return
    }

    toast(editing ? 'Conta atualizada.' : 'Conta criada.')
    setFormOpen(false)
    refresh()
  }

  async function handleDelete() {
    if (!pendingDelete) return
    const { error } = await supabase.from('accounts').delete().eq('id', pendingDelete.id)
    if (error) {
      toast(error.message, 'error')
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
          accounts.length > 0 ? `Patrimônio total: ${formatCurrency(totalBalance)}` : 'Onde seu dinheiro fica.'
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
                    <span className="block truncate text-sm font-medium text-ink">{account.name}</span>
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
                  className={`text-xl font-semibold tracking-tight ${
                    balance < 0 ? 'text-expense-ink' : 'text-ink'
                  }`}
                >
                  {formatCurrency(balance)}
                </p>
                <p className="mt-0.5 text-xs text-ink-3">
                  Saldo inicial {formatCurrency(Number(account.opening_balance))}
                </p>
              </li>
            )
          })}
        </ul>
      )}

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Editar conta' : 'Nova conta'}
      >
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {formError && <ErrorNotice message={formError} />}

          <Field label="Nome">
            {(id) => (
              <TextInput
                id={id}
                value={form.name}
                maxLength={60}
                autoFocus
                placeholder="Ex.: Nubank"
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            )}
          </Field>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Tipo">
              {(id) => (
                <SelectInput
                  id={id}
                  value={form.kind}
                  onChange={(e) => setForm({ ...form, kind: e.target.value as AccountKind })}
                >
                  {ACCOUNT_KIND_KEYS.map((kind) => (
                    <option key={kind} value={kind}>
                      {ACCOUNT_KINDS[kind].label}
                    </option>
                  ))}
                </SelectInput>
              )}
            </Field>
            <Field label="Saldo inicial" hint="Quanto havia antes do primeiro lançamento.">
              {(id) => (
                <CurrencyInput
                  id={id}
                  value={form.openingBalance}
                  onChange={(openingBalance) => setForm({ ...form, openingBalance })}
                />
              )}
            </Field>
          </div>

          <div>
            <p className="mb-1.5 text-sm font-medium text-ink-2">Cor</p>
            <ColorPicker value={form.color} onChange={(color) => setForm({ ...form, color })} />
          </div>

          <ModalFooter>
            <Button type="button" variant="secondary" onClick={() => setFormOpen(false)} disabled={saving}>
              Cancelar
            </Button>
            <Button type="submit" loading={saving}>
              {editing ? 'Salvar' : 'Criar'}
            </Button>
          </ModalFooter>
        </form>
      </Modal>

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
