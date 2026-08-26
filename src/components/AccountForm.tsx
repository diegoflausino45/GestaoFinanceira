import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { useToast } from '../context/ToastContext'
import { Button } from './ui/Button'
import { Field, SelectInput, TextInput } from './ui/Field'
import { CurrencyInput } from './ui/CurrencyInput'
import { ColorPicker } from './ui/Pickers'
import { ErrorNotice } from './ui/Feedback'
import { Modal, ModalFooter } from './ui/Modal'
import { DEFAULT_CATEGORY_COLOR } from '../lib/palette'
import { ACCOUNT_KINDS, ACCOUNT_KIND_KEYS } from '../lib/icons'
import type { Account, AccountKind } from '../types/database'

interface Props {
  open: boolean
  editing: Account | null
  /** Pré-seleciona o tipo ao criar — a tela de Cartões já sabe o que quer. */
  defaultKind?: AccountKind
  onClose: () => void
  onSaved: () => void
}

interface FormState {
  name: string
  kind: AccountKind
  openingBalance: number | null
  creditLimit: number | null
  statementDay: string
  dueDay: string
  color: string
}

function emptyForm(kind: AccountKind): FormState {
  return {
    name: '',
    kind,
    openingBalance: null,
    creditLimit: null,
    statementDay: '',
    dueDay: '',
    color: DEFAULT_CATEGORY_COLOR,
  }
}

/** Vazio vira null; qualquer outra coisa precisa ser um dia real do mês. */
function parseDay(raw: string): number | null | 'invalid' {
  const trimmed = raw.trim()
  if (!trimmed) return null
  const value = Number(trimmed)
  if (!Number.isInteger(value) || value < 1 || value > 31) return 'invalid'
  return value
}

export function AccountForm({ open, editing, defaultKind = 'checking', onClose, onSaved }: Props) {
  const { toast } = useToast()
  const [form, setForm] = useState<FormState>(() => emptyForm(defaultKind))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setError(null)
    setForm(
      editing
        ? {
            name: editing.name,
            kind: editing.kind,
            // Num cartão o saldo inicial é dívida, guardada negativa; o campo
            // pede o valor positivo porque é assim que se pensa nela.
            openingBalance:
              editing.kind === 'credit_card'
                ? -Number(editing.opening_balance) || null
                : Number(editing.opening_balance),
            creditLimit: Number(editing.credit_limit) || null,
            statementDay: editing.statement_day?.toString() ?? '',
            dueDay: editing.due_day?.toString() ?? '',
            color: editing.color,
          }
        : emptyForm(defaultKind)
    )
  }, [open, editing, defaultKind])

  function patch(changes: Partial<FormState>) {
    setForm((current) => ({ ...current, ...changes }))
  }

  const isCard = form.kind === 'credit_card'

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const name = form.name.trim()
    if (!name) {
      setError('Informe um nome.')
      return
    }

    const statementDay = parseDay(form.statementDay)
    const dueDay = parseDay(form.dueDay)
    if (statementDay === 'invalid' || dueDay === 'invalid') {
      setError('Fechamento e vencimento precisam ser dias entre 1 e 31.')
      return
    }
    // Um sem o outro não fecha uma fatura: não dá para saber o período coberto
    // nem quando ela vence, então a tela de faturas ficaria sem o que mostrar.
    if (isCard && (statementDay === null) !== (dueDay === null)) {
      setError('Informe o fechamento e o vencimento juntos, ou deixe os dois em branco.')
      return
    }

    setSaving(true)
    setError(null)

    const opening = form.openingBalance ?? 0
    const payload = {
      name,
      kind: form.kind,
      opening_balance: isCard ? -opening : opening,
      credit_limit: isCard ? (form.creditLimit ?? 0) : 0,
      statement_day: isCard ? statementDay : null,
      due_day: isCard ? dueDay : null,
      color: form.color,
      archived: false,
    }

    const { error: failure } = editing
      ? await supabase.from('accounts').update(payload).eq('id', editing.id)
      : await supabase.from('accounts').insert(payload)

    setSaving(false)

    if (failure) {
      setError(failure.message)
      return
    }

    toast(editing ? 'Conta atualizada.' : 'Conta criada.')
    onClose()
    onSaved()
  }

  const title = editing ? (isCard ? 'Editar cartão' : 'Editar conta') : isCard ? 'Novo cartão' : 'Nova conta'

  return (
    <Modal open={open} onClose={onClose} title={title}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {error && <ErrorNotice message={error} />}

        <Field label="Nome">
          {(id) => (
            <TextInput
              id={id}
              value={form.name}
              maxLength={60}
              autoFocus
              placeholder={isCard ? 'Ex.: Nubank' : 'Ex.: Conta corrente'}
              onChange={(e) => patch({ name: e.target.value })}
            />
          )}
        </Field>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Tipo">
            {(id) => (
              <SelectInput
                id={id}
                value={form.kind}
                onChange={(e) => patch({ kind: e.target.value as AccountKind })}
              >
                {ACCOUNT_KIND_KEYS.map((kind) => (
                  <option key={kind} value={kind}>
                    {ACCOUNT_KINDS[kind].label}
                  </option>
                ))}
              </SelectInput>
            )}
          </Field>
          <Field
            label={isCard ? 'Dívida inicial' : 'Saldo inicial'}
            hint={
              isCard
                ? 'Quanto já devia antes do primeiro lançamento.'
                : 'Quanto havia antes do primeiro lançamento.'
            }
          >
            {(id) => (
              <CurrencyInput
                id={id}
                value={form.openingBalance}
                onChange={(openingBalance) => patch({ openingBalance })}
              />
            )}
          </Field>
        </div>

        {isCard && (
          <div className="flex flex-col gap-4 rounded-lg border border-line bg-elevated p-4">
            <p className="text-xs text-ink-3">
              Com fechamento e vencimento preenchidos, as compras passam a ser agrupadas em
              faturas e cada parcela cai numa fatura diferente.
            </p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Field label="Limite">
                {(id) => (
                  <CurrencyInput
                    id={id}
                    value={form.creditLimit}
                    onChange={(creditLimit) => patch({ creditLimit })}
                  />
                )}
              </Field>
              <Field label="Fecha dia">
                {(id) => (
                  <TextInput
                    id={id}
                    type="number"
                    min={1}
                    max={31}
                    inputMode="numeric"
                    placeholder="28"
                    value={form.statementDay}
                    onChange={(e) => patch({ statementDay: e.target.value })}
                  />
                )}
              </Field>
              <Field label="Vence dia">
                {(id) => (
                  <TextInput
                    id={id}
                    type="number"
                    min={1}
                    max={31}
                    inputMode="numeric"
                    placeholder="5"
                    value={form.dueDay}
                    onChange={(e) => patch({ dueDay: e.target.value })}
                  />
                )}
              </Field>
            </div>
          </div>
        )}

        <div>
          <p className="mb-1.5 text-sm font-medium text-ink-2">Cor</p>
          <ColorPicker value={form.color} onChange={(color) => patch({ color })} />
        </div>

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
