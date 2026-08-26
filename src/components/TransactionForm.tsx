import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { useData } from '../context/DataContext'
import { useToast } from '../context/ToastContext'
import { Button } from './ui/Button'
import { Field, SelectInput, TextArea, TextInput } from './ui/Field'
import { CurrencyInput } from './ui/CurrencyInput'
import { Modal, ModalFooter } from './ui/Modal'
import { ErrorNotice } from './ui/Feedback'
import { cardTerms, installmentDates } from '../lib/creditCard'
import { formatCurrency, formatDate, todayISO } from '../lib/format'
import { cn } from '../lib/cn'
import type { Transaction, TransactionType } from '../types/database'

interface Props {
  open: boolean
  editing: Transaction | null
  onClose: () => void
  onSaved: () => void
}

interface FormState {
  type: TransactionType
  amount: number | null
  description: string
  categoryId: string
  accountId: string
  occurredOn: string
  notes: string
  installments: number
}

/** Até 24 de um em um, e daí em diante só os prazos que os lojistas oferecem. */
const INSTALLMENT_OPTIONS = [
  ...Array.from({ length: 24 }, (_, index) => index + 1),
  30, 36, 48, 60, 72,
]

function emptyForm(): FormState {
  return {
    type: 'expense',
    amount: null,
    description: '',
    categoryId: '',
    accountId: '',
    occurredOn: todayISO(),
    notes: '',
    installments: 1,
  }
}

/**
 * Divide o total em centavos inteiros. O resto vai para as primeiras parcelas —
 * R$ 100 em 3x vira 33,34 + 33,33 + 33,33, que é como a maquininha faz, e a
 * soma bate com o total em vez de errar por um centavo.
 */
function splitAmount(total: number, count: number): number[] {
  const cents = Math.round(total * 100)
  const base = Math.floor(cents / count)
  const remainder = cents - base * count
  return Array.from({ length: count }, (_, index) => (base + (index < remainder ? 1 : 0)) / 100)
}

export function TransactionForm({ open, editing, onClose, onSaved }: Props) {
  const { categories, accounts } = useData()
  const { toast } = useToast()
  const [form, setForm] = useState<FormState>(emptyForm)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setError(null)
    setForm(
      editing
        ? {
            type: editing.type,
            amount: Number(editing.amount),
            description: editing.description,
            categoryId: editing.category_id ?? '',
            accountId: editing.account_id ?? '',
            occurredOn: editing.occurred_on,
            notes: editing.notes,
            installments: 1,
          }
        : emptyForm()
    )
  }, [open, editing])

  function patch(changes: Partial<FormState>) {
    setForm((current) => ({ ...current, ...changes }))
  }

  const account = accounts.find((item) => item.id === form.accountId)
  // Parcelar só faz sentido numa saída, e editar mexe numa parcela só.
  const canSplit = form.type === 'expense' && !editing
  const splitting = canSplit && form.installments > 1

  const plan = useMemo(() => {
    if (!splitting || !form.amount || form.amount <= 0) return null
    const amounts = splitAmount(form.amount, form.installments)
    const dates = installmentDates(
      account ? cardTerms(account) : null,
      form.occurredOn,
      form.installments
    )
    return { amounts, dates }
  }, [splitting, form.amount, form.installments, form.occurredOn, account])

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!form.amount || form.amount <= 0) {
      setError('Informe um valor maior que zero.')
      return
    }

    setSaving(true)
    setError(null)

    const base = {
      type: form.type,
      description: form.description.trim(),
      category_id: form.categoryId || null,
      account_id: form.accountId || null,
      notes: form.notes.trim(),
    }

    let failure
    if (plan) {
      // Uma linha por parcela: cada mês recebe o gasto que realmente pesa nele,
      // e o orçamento da categoria continua batendo com o extrato.
      const group = crypto.randomUUID()
      const rows = plan.amounts.map((amount, index) => ({
        ...base,
        amount,
        occurred_on: plan.dates[index],
        installment_group: group,
        installment_no: index + 1,
        installment_total: form.installments,
      }))
      failure = (await supabase.from('transactions').insert(rows)).error
    } else {
      const payload = { ...base, amount: form.amount, occurred_on: form.occurredOn }
      failure = editing
        ? (await supabase.from('transactions').update(payload).eq('id', editing.id)).error
        : (await supabase.from('transactions').insert(payload)).error
    }

    setSaving(false)

    if (failure) {
      setError(failure.message)
      return
    }

    toast(
      editing
        ? 'Transação atualizada.'
        : plan
          ? `Compra em ${form.installments}x registrada.`
          : 'Transação registrada.'
    )
    onSaved()
    onClose()
  }

  // A category belongs to one side of the ledger; switching type invalidates it.
  const available = categories.filter((c) => c.type === form.type && !c.archived)
  const openAccounts = accounts.filter((a) => !a.archived)

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? 'Editar transação' : 'Nova transação'}
      description={editing ? undefined : 'Registre uma receita ou despesa.'}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {error && <ErrorNotice message={error} />}

        <div role="radiogroup" aria-label="Tipo" className="grid grid-cols-2 gap-1 rounded-lg bg-elevated p-1">
          {(['expense', 'income'] as const).map((value) => {
            const selected = form.type === value
            return (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => patch({ type: value, categoryId: '', installments: 1 })}
                className={cn(
                  'rounded-md py-2 text-sm font-medium transition-colors duration-150',
                  selected
                    ? value === 'income'
                      ? 'bg-surface text-income-ink shadow-[var(--shadow-card)]'
                      : 'bg-surface text-expense-ink shadow-[var(--shadow-card)]'
                    : 'text-ink-3 hover:text-ink'
                )}
              >
                {value === 'income' ? 'Receita' : 'Despesa'}
              </button>
            )
          })}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label={splitting ? 'Valor total' : 'Valor'}>
            {(id) => (
              <CurrencyInput
                id={id}
                value={form.amount}
                onChange={(amount) => patch({ amount })}
                required
                autoFocus
              />
            )}
          </Field>
          <Field label="Data">
            {(id) => (
              <TextInput
                id={id}
                type="date"
                required
                value={form.occurredOn}
                onChange={(e) => patch({ occurredOn: e.target.value })}
              />
            )}
          </Field>
        </div>

        <Field label="Descrição">
          {(id) => (
            <TextInput
              id={id}
              value={form.description}
              maxLength={120}
              placeholder="Ex.: Mercado do mês"
              onChange={(e) => patch({ description: e.target.value })}
            />
          )}
        </Field>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field
            label="Categoria"
            hint={available.length === 0 ? 'Nenhuma categoria deste tipo.' : undefined}
          >
            {(id) => (
              <SelectInput
                id={id}
                value={form.categoryId}
                onChange={(e) => patch({ categoryId: e.target.value })}
              >
                <option value="">Sem categoria</option>
                {available.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </SelectInput>
            )}
          </Field>
          <Field label="Conta" hint={openAccounts.length === 0 ? 'Nenhuma conta cadastrada.' : undefined}>
            {(id) => (
              <SelectInput
                id={id}
                value={form.accountId}
                onChange={(e) => patch({ accountId: e.target.value })}
              >
                <option value="">Sem conta</option>
                {openAccounts.map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.name}
                  </option>
                ))}
              </SelectInput>
            )}
          </Field>
        </div>

        {canSplit && (
          <Field
            label="Parcelamento"
            hint={
              account?.kind === 'credit_card' && !cardTerms(account)
                ? 'Sem fechamento configurado, as parcelas caem de mês em mês.'
                : undefined
            }
          >
            {(id) => (
              <SelectInput
                id={id}
                value={form.installments}
                onChange={(e) => patch({ installments: Number(e.target.value) })}
              >
                {INSTALLMENT_OPTIONS.map((count) => (
                  <option key={count} value={count}>
                    {count === 1 ? 'À vista' : `${count}x`}
                  </option>
                ))}
              </SelectInput>
            )}
          </Field>
        )}

        {plan && (
          <div className="rounded-lg border border-line bg-elevated px-4 py-3">
            <p className="text-sm text-ink">
              <strong className="font-medium">
                {form.installments}x de {formatCurrency(plan.amounts[plan.amounts.length - 1])}
              </strong>
              {plan.amounts[0] !== plan.amounts[plan.amounts.length - 1] && (
                <> — a primeira sai por {formatCurrency(plan.amounts[0])}</>
              )}
            </p>
            <p className="mt-1 text-xs text-ink-3">
              De {formatDate(plan.dates[0])} a {formatDate(plan.dates[plan.dates.length - 1])}
              {account?.kind === 'credit_card' && cardTerms(account)
                ? ' · uma parcela por fatura'
                : ''}
            </p>
          </div>
        )}

        <Field label="Observações">
          {(id) => (
            <TextArea
              id={id}
              rows={2}
              maxLength={500}
              value={form.notes}
              placeholder="Opcional"
              onChange={(e) => patch({ notes: e.target.value })}
            />
          )}
        </Field>

        <ModalFooter>
          <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button type="submit" loading={saving}>
            {editing ? 'Salvar' : plan ? `Adicionar ${form.installments} parcelas` : 'Adicionar'}
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  )
}
