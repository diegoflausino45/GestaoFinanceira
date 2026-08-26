import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { useData } from '../context/DataContext'
import { useToast } from '../context/ToastContext'
import { Button } from './ui/Button'
import { Field, SelectInput, TextArea, TextInput } from './ui/Field'
import { CurrencyInput } from './ui/CurrencyInput'
import { Modal, ModalFooter } from './ui/Modal'
import { ErrorNotice } from './ui/Feedback'
import { todayISO } from '../lib/format'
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
}

function emptyForm(): FormState {
  return {
    type: 'expense',
    amount: null,
    description: '',
    categoryId: '',
    accountId: '',
    occurredOn: todayISO(),
    notes: '',
  }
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
          }
        : emptyForm()
    )
  }, [open, editing])

  function patch(changes: Partial<FormState>) {
    setForm((current) => ({ ...current, ...changes }))
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!form.amount || form.amount <= 0) {
      setError('Informe um valor maior que zero.')
      return
    }

    setSaving(true)
    setError(null)

    const payload = {
      type: form.type,
      amount: form.amount,
      description: form.description.trim(),
      category_id: form.categoryId || null,
      account_id: form.accountId || null,
      occurred_on: form.occurredOn,
      notes: form.notes.trim(),
    }

    const { error } = editing
      ? await supabase.from('transactions').update(payload).eq('id', editing.id)
      : await supabase.from('transactions').insert(payload)

    setSaving(false)

    if (error) {
      setError(error.message)
      return
    }

    toast(editing ? 'Transação atualizada.' : 'Transação registrada.')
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
                onClick={() => patch({ type: value, categoryId: '' })}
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
          <Field label="Valor">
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
            {editing ? 'Salvar' : 'Adicionar'}
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  )
}
