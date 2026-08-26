import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { useData } from '../context/DataContext'
import { useToast } from '../context/ToastContext'
import { Button } from './ui/Button'
import { Field, SelectInput, TextArea, TextInput } from './ui/Field'
import { CurrencyInput } from './ui/CurrencyInput'
import { ErrorNotice } from './ui/Feedback'
import { Modal, ModalFooter } from './ui/Modal'
import { buildSchedule, installmentType } from '../lib/loans'
import { formatCurrency, todayISO } from '../lib/format'
import { cn } from '../lib/cn'
import type { AmortizationKind, Loan, LoanDirection } from '../types/database'

interface Props {
  open: boolean
  editing: Loan | null
  onClose: () => void
  onSaved: () => void
}

interface FormState {
  name: string
  direction: LoanDirection
  amortization: AmortizationKind
  principal: number | null
  interestRate: string
  installments: string
  firstDueDate: string
  accountId: string
  categoryId: string
  counterparty: string
  notes: string
}

const DIRECTIONS: Array<{ value: LoanDirection; label: string; hint: string }> = [
  { value: 'borrowed', label: 'Peguei emprestado', hint: 'O dinheiro entra e as parcelas saem.' },
  { value: 'lent', label: 'Emprestei', hint: 'O dinheiro sai e as parcelas voltam.' },
]

function emptyForm(): FormState {
  return {
    name: '',
    direction: 'borrowed',
    amortization: 'price',
    principal: null,
    interestRate: '0',
    installments: '12',
    firstDueDate: todayISO(),
    accountId: '',
    categoryId: '',
    counterparty: '',
    notes: '',
  }
}

export function LoanForm({ open, editing, onClose, onSaved }: Props) {
  const { accounts, categories } = useData()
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
            name: editing.name,
            direction: editing.direction,
            amortization: editing.amortization,
            principal: Number(editing.principal),
            interestRate: String(Number(editing.interest_rate)),
            installments: String(editing.installments),
            firstDueDate: editing.first_due_date,
            accountId: editing.account_id ?? '',
            categoryId: editing.category_id ?? '',
            counterparty: editing.counterparty,
            notes: editing.notes,
          }
        : emptyForm()
    )
  }, [open, editing])

  function patch(changes: Partial<FormState>) {
    setForm((current) => ({ ...current, ...changes }))
  }

  const rate = Number(form.interestRate.replace(',', '.'))
  const count = Number(form.installments)

  // O cronograma é barato de calcular e responde a cada tecla: dá para ver o
  // efeito dos juros antes de salvar.
  const preview = useMemo(() => {
    if (!form.principal || form.principal <= 0) return null
    if (!Number.isInteger(count) || count < 1 || count > 480) return null
    if (!Number.isFinite(rate) || rate < 0 || rate >= 100) return null
    const schedule = buildSchedule({
      principal: form.principal,
      interest_rate: rate,
      installments: count,
      first_due_date: form.firstDueDate || todayISO(),
      amortization: form.amortization,
    })
    if (schedule.length === 0) return null
    const total = schedule.reduce((sum, row) => sum + row.amount, 0)
    return {
      first: schedule[0],
      last: schedule[schedule.length - 1],
      total,
      interest: total - form.principal,
      constant: form.amortization === 'price',
    }
  }, [form.principal, form.amortization, form.firstDueDate, rate, count])

  const available = categories.filter(
    (category) => category.type === installmentType(form.direction) && !category.archived
  )
  const openAccounts = accounts.filter((account) => !account.archived)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()

    const name = form.name.trim()
    if (!name) {
      setError('Informe um nome.')
      return
    }
    if (!form.principal || form.principal <= 0) {
      setError('Informe o valor emprestado.')
      return
    }
    if (!Number.isInteger(count) || count < 1 || count > 480) {
      setError('O número de parcelas precisa estar entre 1 e 480.')
      return
    }
    if (!Number.isFinite(rate) || rate < 0 || rate >= 100) {
      setError('A taxa de juros precisa estar entre 0 e 99,99% ao mês.')
      return
    }
    if (!form.firstDueDate) {
      setError('Informe a data da primeira parcela.')
      return
    }

    setSaving(true)
    setError(null)

    const payload = {
      name,
      direction: form.direction,
      amortization: form.amortization,
      principal: form.principal,
      interest_rate: rate,
      installments: count,
      first_due_date: form.firstDueDate,
      account_id: form.accountId || null,
      category_id: form.categoryId || null,
      counterparty: form.counterparty.trim(),
      notes: form.notes.trim(),
      archived: false,
    }

    const { error: failure } = editing
      ? await supabase.from('loans').update(payload).eq('id', editing.id)
      : await supabase.from('loans').insert(payload)

    setSaving(false)

    if (failure) {
      setError(failure.message)
      return
    }

    toast(editing ? 'Empréstimo atualizado.' : 'Empréstimo cadastrado.')
    onClose()
    onSaved()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? 'Editar empréstimo' : 'Novo empréstimo'}
      description={
        editing
          ? 'Mudar os termos recalcula o cronograma; as parcelas já lançadas continuam como estão.'
          : undefined
      }
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {error && <ErrorNotice message={error} />}

        <div role="radiogroup" aria-label="Direção" className="grid grid-cols-2 gap-1 rounded-lg bg-elevated p-1">
          {DIRECTIONS.map(({ value, label }) => {
            const active = form.direction === value
            return (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => patch({ direction: value, categoryId: '' })}
                className={cn(
                  'rounded-md py-2 text-sm font-medium transition-colors duration-150',
                  active ? 'bg-surface text-ink shadow-[var(--shadow-card)]' : 'text-ink-3 hover:text-ink'
                )}
              >
                {label}
              </button>
            )
          })}
        </div>
        <p className="-mt-2 text-xs text-ink-3">
          {DIRECTIONS.find((item) => item.value === form.direction)?.hint}
        </p>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Nome">
            {(id) => (
              <TextInput
                id={id}
                value={form.name}
                maxLength={80}
                autoFocus
                placeholder="Ex.: Consignado"
                onChange={(e) => patch({ name: e.target.value })}
              />
            )}
          </Field>
          <Field label="Com quem" hint="Opcional.">
            {(id) => (
              <TextInput
                id={id}
                value={form.counterparty}
                maxLength={80}
                placeholder="Ex.: Banco X"
                onChange={(e) => patch({ counterparty: e.target.value })}
              />
            )}
          </Field>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Field label="Valor">
            {(id) => (
              <CurrencyInput
                id={id}
                value={form.principal}
                onChange={(principal) => patch({ principal })}
                required
              />
            )}
          </Field>
          <Field label="Juros % a.m." hint="0 se não houver.">
            {(id) => (
              <TextInput
                id={id}
                type="number"
                min={0}
                max={99.99}
                step={0.01}
                inputMode="decimal"
                value={form.interestRate}
                onChange={(e) => patch({ interestRate: e.target.value })}
              />
            )}
          </Field>
          <Field label="Parcelas">
            {(id) => (
              <TextInput
                id={id}
                type="number"
                min={1}
                max={480}
                inputMode="numeric"
                value={form.installments}
                onChange={(e) => patch({ installments: e.target.value })}
              />
            )}
          </Field>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Sistema">
            {(id) => (
              <SelectInput
                id={id}
                value={form.amortization}
                onChange={(e) => patch({ amortization: e.target.value as AmortizationKind })}
              >
                <option value="price">Price — parcela fixa</option>
                <option value="sac">SAC — parcela decrescente</option>
              </SelectInput>
            )}
          </Field>
          <Field label="Primeira parcela">
            {(id) => (
              <TextInput
                id={id}
                type="date"
                required
                value={form.firstDueDate}
                onChange={(e) => patch({ firstDueDate: e.target.value })}
              />
            )}
          </Field>
        </div>

        {preview && (
          <div className="rounded-lg border border-line bg-elevated px-4 py-3">
            <p className="text-sm text-ink">
              {preview.constant ? (
                <>
                  <strong className="font-medium">
                    {count}x de {formatCurrency(preview.first.amount)}
                  </strong>
                </>
              ) : (
                <>
                  <strong className="font-medium">{count} parcelas</strong> de{' '}
                  {formatCurrency(preview.first.amount)} a {formatCurrency(preview.last.amount)}
                </>
              )}
            </p>
            <p className="mt-1 text-xs text-ink-3">
              Total {formatCurrency(preview.total)} · juros {formatCurrency(preview.interest)}
            </p>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Conta" hint="Onde o dinheiro entra e de onde as parcelas saem.">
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
          <Field
            label="Categoria das parcelas"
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
