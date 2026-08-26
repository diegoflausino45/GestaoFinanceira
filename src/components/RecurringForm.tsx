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
import { startOfMonth, toDateOnly } from '../lib/format'
import { cn } from '../lib/cn'
import type { RecurringEntry, TransactionType } from '../types/database'

interface Props {
  open: boolean
  editing: RecurringEntry | null
  onClose: () => void
  onSaved: () => void
}

interface FormState {
  type: TransactionType
  amount: number | null
  description: string
  categoryId: string
  accountId: string
  dayOfMonth: string
  notes: string
  hasEnd: boolean
  endMonth: string
}

function emptyForm(): FormState {
  return {
    type: 'expense',
    amount: null,
    description: '',
    categoryId: '',
    accountId: '',
    dayOfMonth: '5',
    notes: '',
    hasEnd: false,
    endMonth: '',
  }
}

/** <input type="month"> speaks YYYY-MM; the column stores the 1st of that month. */
function monthInputToDate(value: string): string {
  return `${value}-01`
}

function dateToMonthInput(value: string): string {
  return value.slice(0, 7)
}

export function RecurringForm({ open, editing, onClose, onSaved }: Props) {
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
            dayOfMonth: String(editing.day_of_month),
            notes: editing.notes,
            hasEnd: editing.end_month !== null,
            endMonth: editing.end_month ? dateToMonthInput(editing.end_month) : '',
          }
        : emptyForm()
    )
  }, [open, editing])

  function patch(changes: Partial<FormState>) {
    setForm((current) => ({ ...current, ...changes }))
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()

    const description = form.description.trim()
    const day = Number(form.dayOfMonth)

    if (!description) {
      setError('Informe uma descrição.')
      return
    }
    if (!form.amount || form.amount <= 0) {
      setError('Informe um valor maior que zero.')
      return
    }
    if (!Number.isInteger(day) || day < 1 || day > 31) {
      setError('O dia precisa estar entre 1 e 31.')
      return
    }
    if (form.hasEnd && !form.endMonth) {
      setError('Informe o mês final ou desmarque o encerramento.')
      return
    }

    setSaving(true)
    setError(null)

    const payload = {
      type: form.type,
      amount: form.amount,
      description,
      category_id: form.categoryId || null,
      account_id: form.accountId || null,
      day_of_month: day,
      notes: form.notes.trim(),
      end_month: form.hasEnd ? monthInputToDate(form.endMonth) : null,
    }

    const { error } = editing
      ? await supabase.from('recurring_entries').update(payload).eq('id', editing.id)
      : await supabase
          .from('recurring_entries')
          .insert({ ...payload, start_month: toDateOnly(startOfMonth(new Date())) })

    setSaving(false)

    if (error) {
      setError(error.message)
      return
    }

    toast(editing ? 'Lançamento fixo atualizado.' : 'Lançamento fixo criado.')
    onSaved()
    onClose()
  }

  const available = categories.filter((c) => c.type === form.type && !c.archived)
  const openAccounts = accounts.filter((a) => !a.archived)

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? 'Editar lançamento fixo' : 'Novo lançamento fixo'}
      description="Um valor que se repete todo mês, como aluguel ou salário."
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
                {value === 'income' ? 'Receita fixa' : 'Despesa fixa'}
              </button>
            )
          })}
        </div>

        <Field label="Descrição">
          {(id) => (
            <TextInput
              id={id}
              value={form.description}
              maxLength={120}
              autoFocus
              placeholder={form.type === 'income' ? 'Ex.: Salário' : 'Ex.: Aluguel'}
              onChange={(e) => patch({ description: e.target.value })}
            />
          )}
        </Field>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Valor">
            {(id) => (
              <CurrencyInput
                id={id}
                value={form.amount}
                onChange={(amount) => patch({ amount })}
                required
              />
            )}
          </Field>
          <Field label="Dia do mês" hint="29 a 31 caem no último dia dos meses curtos.">
            {(id) => (
              <TextInput
                id={id}
                type="number"
                min={1}
                max={31}
                required
                value={form.dayOfMonth}
                onChange={(e) => patch({ dayOfMonth: e.target.value })}
              />
            )}
          </Field>
        </div>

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

        <div className="flex flex-col gap-2">
          <label className="flex items-center gap-2 text-sm text-ink-2">
            <input
              type="checkbox"
              checked={form.hasEnd}
              onChange={(e) => patch({ hasEnd: e.target.checked })}
              className="size-4 accent-[var(--c-brand-solid)]"
            />
            Tem data para acabar
          </label>
          {form.hasEnd && (
            <Field label="Último mês">
              {(id) => (
                <TextInput
                  id={id}
                  type="month"
                  value={form.endMonth}
                  onChange={(e) => patch({ endMonth: e.target.value })}
                />
              )}
            </Field>
          )}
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
            {editing ? 'Salvar' : 'Criar'}
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  )
}
