import { useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowRight } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useToast } from '../context/ToastContext'
import { Button } from './ui/Button'
import { Field, SelectInput, TextInput } from './ui/Field'
import { CurrencyInput } from './ui/CurrencyInput'
import { ErrorNotice } from './ui/Feedback'
import { Modal, ModalFooter } from './ui/Modal'
import { formatCurrency, todayISO } from '../lib/format'
import type { StatementCycle } from '../lib/creditCard'
import type { Account } from '../types/database'

/**
 * Montado só enquanto está aberto — é o que deixa o estado inicial sair
 * direto das props. Um efeito de "reset ao abrir" voltaria a sugerir o valor
 * da fatura a cada render do pai, apagando um pagamento parcial já digitado.
 */
interface Props {
  card: Account
  cycle: StatementCycle | null
  /** Valor da fatura, usado como sugestão — o pagamento pode ser parcial. */
  suggested: number
  /** Contas que podem pagar: qualquer uma que não seja o próprio cartão. */
  sources: Account[]
  onClose: () => void
  onSaved: () => void
}

export function CardPaymentForm({ card, cycle, suggested, sources, onClose, onSaved }: Props) {
  const { toast } = useToast()
  const [sourceId, setSourceId] = useState(() => sources[0]?.id ?? '')
  const [amount, setAmount] = useState<number | null>(() => (suggested > 0 ? suggested : null))
  const [paidOn, setPaidOn] = useState(todayISO)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!amount || amount <= 0) {
      setError('Informe um valor maior que zero.')
      return
    }
    if (!sourceId) {
      setError('Escolha a conta que vai pagar.')
      return
    }

    setSaving(true)
    setError(null)

    const description = cycle
      ? `Pagamento fatura ${card.name} · ${cycle.label}`
      : `Pagamento fatura ${card.name}`

    // As duas pernas do mesmo movimento: sai da conta, entra no cartão. O
    // transfer_group as mantém juntas e as tira dos totais de receita e despesa
    // — a compra já foi contada como despesa no dia em que aconteceu.
    const transferGroup = crypto.randomUUID()
    const { error: failure } = await supabase.from('transactions').insert([
      {
        account_id: sourceId,
        type: 'expense' as const,
        amount,
        description,
        occurred_on: paidOn,
        transfer_group: transferGroup,
      },
      {
        account_id: card.id,
        type: 'income' as const,
        amount,
        description,
        occurred_on: paidOn,
        transfer_group: transferGroup,
      },
    ])

    setSaving(false)

    if (failure) {
      setError(failure.message)
      return
    }

    toast('Pagamento registrado.')
    onClose()
    onSaved()
  }

  const source = sources.find((account) => account.id === sourceId)

  return (
    <Modal
      open
      onClose={onClose}
      title="Pagar fatura"
      description={cycle ? `${card.name} · ${cycle.label}` : card.name}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {error && <ErrorNotice message={error} />}

        {sources.length === 0 ? (
          <ErrorNotice message="Cadastre uma conta que não seja cartão para poder pagar a fatura." />
        ) : (
          <>
            <div className="flex items-center justify-center gap-3 rounded-lg border border-line bg-elevated px-4 py-3 text-sm">
              <span className="truncate font-medium text-ink">{source?.name ?? 'Conta'}</span>
              <ArrowRight aria-hidden className="size-4 shrink-0 text-ink-3" />
              <span className="truncate font-medium text-ink">{card.name}</span>
            </div>

            <Field label="Pagar com">
              {(id) => (
                <SelectInput id={id} value={sourceId} onChange={(e) => setSourceId(e.target.value)}>
                  {sources.map((account) => (
                    <option key={account.id} value={account.id}>
                      {account.name}
                    </option>
                  ))}
                </SelectInput>
              )}
            </Field>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field
                label="Valor"
                hint={
                  suggested > 0 && amount !== null && Math.abs(amount - suggested) > 0.005
                    ? `Fatura de ${formatCurrency(suggested)}.`
                    : 'Pode ser parcial.'
                }
              >
                {(id) => (
                  <CurrencyInput id={id} value={amount} onChange={setAmount} autoFocus required />
                )}
              </Field>
              <Field label="Data">
                {(id) => (
                  <TextInput
                    id={id}
                    type="date"
                    required
                    value={paidOn}
                    onChange={(e) => setPaidOn(e.target.value)}
                  />
                )}
              </Field>
            </div>

            <p className="text-xs text-ink-3">
              O pagamento sai da conta e abate a dívida do cartão. Ele não entra nas despesas
              do mês — o gasto já foi contado na data de cada compra.
            </p>
          </>
        )}

        <ModalFooter>
          <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button type="submit" loading={saving} disabled={sources.length === 0}>
            Pagar
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  )
}
