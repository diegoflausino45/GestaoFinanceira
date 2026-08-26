import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ArrowLeftRight,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Plus,
  Receipt,
  Settings2,
  Trash2,
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useData } from '../context/DataContext'
import { useToast } from '../context/ToastContext'
import { Button, IconButton } from '../components/ui/Button'
import { Card, CardHeader } from '../components/ui/Card'
import { Badge, EmptyState, ErrorNotice, Skeleton } from '../components/ui/Feedback'
import { PageHeader } from '../components/ui/PageHeader'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { AccountForm } from '../components/AccountForm'
import { CardPaymentForm } from '../components/CardPaymentForm'
import {
  cardTerms,
  cardUsage,
  cycleOfPurchase,
  shiftCycle,
  summarizeStatement,
} from '../lib/creditCard'
import type { StatementSummary } from '../lib/creditCard'
import { formatCurrency, formatDate, formatPercent, todayISO } from '../lib/format'
import { categoryIcon } from '../lib/icons'
import { cn } from '../lib/cn'
import type { Account, Transaction } from '../types/database'

/**
 * "Vencida" exige as duas coisas: o vencimento passou E o cartão ainda deve.
 * Só a data não basta — quem pagou em dia veria um alerta falso, porque o
 * modelo não amarra cada pagamento a uma fatura específica.
 */
function statementBadge(statement: StatementSummary, debt: number, today: string) {
  if (statement.status === 'open') return { label: 'Aberta', tone: 'neutral' as const }
  if (today > statement.cycle.dueOn && debt > 0) return { label: 'Vencida', tone: 'crit' as const }
  return { label: 'Fechada', tone: 'warn' as const }
}

export function Cards() {
  const { accounts, loading: accountsLoading, error: accountsError, refresh } = useData()
  const { toast } = useToast()

  const [rows, setRows] = useState<Transaction[]>([])
  const [rowsLoading, setRowsLoading] = useState(true)
  const [rowsError, setRowsError] = useState<string | null>(null)
  const [reloadToken, setReloadToken] = useState(0)

  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [cycleOffset, setCycleOffset] = useState(0)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Account | null>(null)
  const [payOpen, setPayOpen] = useState(false)
  const [pendingSeries, setPendingSeries] = useState<Transaction | null>(null)

  const cards = useMemo(
    () => accounts.filter((account) => account.kind === 'credit_card' && !account.archived),
    [accounts]
  )
  const cardIds = useMemo(() => cards.map((card) => card.id).join(','), [cards])

  const reload = useCallback(() => setReloadToken((token) => token + 1), [])

  // Todo o histórico dos cartões numa consulta só: a dívida atual precisa de
  // tudo, e a fatura é só um recorte por data em cima do mesmo conjunto.
  useEffect(() => {
    if (!cardIds) {
      setRows([])
      setRowsLoading(false)
      return
    }
    let cancelled = false
    setRowsLoading(true)
    supabase
      .from('transactions')
      .select('*')
      .in('account_id', cardIds.split(','))
      .order('occurred_on', { ascending: false })
      .then(({ data, error }) => {
        if (cancelled) return
        setRowsError(error?.message ?? null)
        setRows(data ?? [])
        setRowsLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [cardIds, reloadToken])

  const rowsByCard = useMemo(() => {
    const map = new Map<string, Transaction[]>()
    for (const row of rows) {
      if (!row.account_id) continue
      const list = map.get(row.account_id)
      if (list) list.push(row)
      else map.set(row.account_id, [row])
    }
    return map
  }, [rows])

  const selected = cards.find((card) => card.id === selectedId) ?? cards[0] ?? null
  const terms = useMemo(() => (selected ? cardTerms(selected) : null), [selected])
  const today = todayISO()

  const cycle = useMemo(
    () => (terms ? shiftCycle(terms, cycleOfPurchase(terms, today), cycleOffset) : null),
    [terms, today, cycleOffset]
  )

  const statement = useMemo(
    () =>
      cycle && selected ? summarizeStatement(cycle, rowsByCard.get(selected.id) ?? [], today) : null,
    [cycle, selected, rowsByCard, today]
  )

  const selectedDebt = selected ? cardUsage(selected, rowsByCard.get(selected.id) ?? []).debt : 0

  function openCard(card: Account) {
    setSelectedId(card.id)
    setCycleOffset(0)
  }

  async function deleteSeries() {
    if (!pendingSeries?.installment_group) return
    const { error } = await supabase
      .from('transactions')
      .delete()
      .eq('installment_group', pendingSeries.installment_group)

    if (error) toast(error.message, 'error')
    else toast('Compra parcelada excluída.')
    setPendingSeries(null)
    reload()
  }

  const sources = accounts.filter((account) => account.kind !== 'credit_card' && !account.archived)
  const loading = accountsLoading || rowsLoading
  const error = accountsError ?? rowsError

  return (
    <>
      <PageHeader title="Cartões" description="Limite, fatura e compras parceladas.">
        <Button
          onClick={() => {
            setEditing(null)
            setFormOpen(true)
          }}
        >
          <Plus className="size-4" />
          Novo cartão
        </Button>
      </PageHeader>

      {error && (
        <div className="mb-4">
          <ErrorNotice message={error} />
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-36 w-full" />
          ))}
        </div>
      ) : cards.length === 0 ? (
        <Card>
          <EmptyState
            icon={CreditCard}
            title="Nenhum cartão"
            description="Cadastre um cartão para acompanhar o limite, agrupar as compras em faturas e parcelar."
            action={
              <Button
                onClick={() => {
                  setEditing(null)
                  setFormOpen(true)
                }}
              >
                <Plus className="size-4" />
                Novo cartão
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          <ul className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {cards.map((card) => (
              <li key={card.id}>
                <CardTile
                  card={card}
                  rows={rowsByCard.get(card.id) ?? []}
                  selected={card.id === selected?.id}
                  onSelect={() => openCard(card)}
                />
              </li>
            ))}
          </ul>

          {selected && (
            <Card>
              <CardHeader
                title={cycle ? `Fatura de ${cycle.label}` : selected.name}
                description={
                  cycle
                    ? `${formatDate(cycle.start)} a ${formatDate(cycle.end)} · vence ${formatDate(cycle.dueOn)}`
                    : 'Sem fechamento configurado.'
                }
                action={
                  <span className="flex items-center gap-2">
                    {cycle && (
                      <span className="flex items-center gap-0.5 rounded-lg border border-line p-0.5">
                        <IconButton
                          label="Fatura anterior"
                          onClick={() => setCycleOffset((offset) => offset - 1)}
                        >
                          <ChevronLeft className="size-4" />
                        </IconButton>
                        <IconButton
                          label="Próxima fatura"
                          onClick={() => setCycleOffset((offset) => offset + 1)}
                        >
                          <ChevronRight className="size-4" />
                        </IconButton>
                      </span>
                    )}
                    <IconButton
                      label="Configurar cartão"
                      onClick={() => {
                        setEditing(selected)
                        setFormOpen(true)
                      }}
                    >
                      <Settings2 className="size-4" />
                    </IconButton>
                    <Button size="sm" onClick={() => setPayOpen(true)}>
                      Pagar fatura
                    </Button>
                  </span>
                }
              />

              {!terms ? (
                <EmptyState
                  icon={Settings2}
                  title="Fatura não configurada"
                  description="Informe o dia do fechamento e o do vencimento para agrupar as compras em faturas."
                  action={
                    <Button
                      variant="secondary"
                      onClick={() => {
                        setEditing(selected)
                        setFormOpen(true)
                      }}
                    >
                      Configurar
                    </Button>
                  }
                />
              ) : (
                statement && (
                  <StatementPanel
                    statement={statement}
                    badge={statementBadge(statement, selectedDebt, today)}
                    onDeleteSeries={setPendingSeries}
                    color={selected.color}
                  />
                )
              )}
            </Card>
          )}
        </>
      )}

      <AccountForm
        open={formOpen}
        editing={editing}
        defaultKind="credit_card"
        onClose={() => setFormOpen(false)}
        onSaved={() => {
          refresh()
          reload()
        }}
      />

      {selected && payOpen && (
        <CardPaymentForm
          card={selected}
          cycle={cycle}
          suggested={statement?.total ?? 0}
          sources={sources}
          onClose={() => setPayOpen(false)}
          onSaved={reload}
        />
      )}

      <ConfirmDialog
        open={pendingSeries !== null}
        title="Excluir compra parcelada"
        message={
          pendingSeries
            ? `Todas as ${pendingSeries.installment_total} parcelas de "${pendingSeries.description || 'sem descrição'}" serão removidas, inclusive as de faturas futuras.`
            : ''
        }
        onConfirm={deleteSeries}
        onCancel={() => setPendingSeries(null)}
      />
    </>
  )
}

function CardTile({
  card,
  rows,
  selected,
  onSelect,
}: {
  card: Account
  rows: Transaction[]
  selected: boolean
  onSelect: () => void
}) {
  const usage = cardUsage(card, rows)
  const terms = cardTerms(card)
  // Acima de 90% do limite a barra deixa de ser informativa e vira alerta.
  const tight = usage.ratio !== null && usage.ratio >= 0.9
  const percent = usage.ratio === null ? 0 : Math.min(usage.ratio, 1) * 100

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={cn(
        'w-full rounded-xl border bg-surface p-4 text-left shadow-[var(--shadow-card)]',
        'transition-colors duration-150',
        selected ? 'border-brand' : 'border-line hover:border-line-strong'
      )}
    >
      <div className="mb-3 flex items-start gap-3">
        <span
          className="flex size-10 shrink-0 items-center justify-center rounded-lg"
          style={{ backgroundColor: `${card.color}1f` }}
        >
          <CreditCard aria-hidden className="size-5" style={{ color: card.color }} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-ink">{card.name}</span>
          <span className="block text-xs text-ink-3">
            {terms ? `Fecha dia ${terms.statementDay} · vence dia ${terms.dueDay}` : 'Sem fatura configurada'}
          </span>
        </span>
      </div>

      <p className="tabular text-xl font-semibold tracking-tight text-ink">
        {formatCurrency(usage.debt)}
      </p>
      <p className="mt-0.5 text-xs text-ink-3">Em aberto no cartão</p>

      {usage.limit > 0 && (
        <>
          <div
            className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-elevated"
            role="img"
            aria-label={`${formatPercent(usage.ratio ?? 0)} do limite usado`}
          >
            <div
              className="h-full rounded-full transition-[width] duration-300"
              style={{
                width: `${percent}%`,
                backgroundColor: tight ? 'var(--c-crit)' : card.color,
              }}
            />
          </div>
          <p className={cn('mt-1.5 text-xs', tight ? 'text-crit' : 'text-ink-3')}>
            <span className="tabular">{formatCurrency(usage.available)}</span> disponíveis de{' '}
            <span className="tabular">{formatCurrency(usage.limit)}</span>
          </p>
        </>
      )}
    </button>
  )
}

function StatementPanel({
  statement,
  badge,
  onDeleteSeries,
  color,
}: {
  statement: StatementSummary
  badge: { label: string; tone: 'neutral' | 'warn' | 'crit' }
  onDeleteSeries: (row: Transaction) => void
  color: string
}) {
  const { categoryById } = useData()

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
        <div>
          <p className="tabular text-2xl font-semibold tracking-tight text-ink">
            {formatCurrency(statement.total)}
          </p>
          <p className="mt-0.5 text-xs text-ink-3">
            Compras de {statement.entries.length}{' '}
            {statement.entries.length === 1 ? 'lançamento' : 'lançamentos'}
            {statement.credits > 0 && (
              <>
                {' · '}
                <span className="tabular text-income-ink">
                  {formatCurrency(statement.credits)}
                </span>{' '}
                em pagamentos no período
              </>
            )}
          </p>
        </div>
        <Badge tone={badge.tone}>{badge.label}</Badge>
      </div>

      {statement.entries.length === 0 ? (
        <EmptyState
          icon={Receipt}
          title="Fatura sem lançamentos"
          description="As compras feitas no cartão dentro deste período aparecem aqui."
        />
      ) : (
        <ul className="divide-y divide-line">
          {statement.entries.map((row) => {
            const category = categoryById(row.category_id)
            const isTransfer = row.transfer_group !== null
            const Icon = isTransfer ? ArrowLeftRight : categoryIcon(category?.icon ?? 'tag')
            const tint = isTransfer ? color : (category?.color ?? '#767570')

            return (
              <li key={row.id} className="group flex items-center gap-3 px-4 py-3 sm:px-5">
                <span
                  className="flex size-9 shrink-0 items-center justify-center rounded-lg"
                  style={{ backgroundColor: `${tint}1f` }}
                >
                  <Icon aria-hidden className="size-4" style={{ color: tint }} />
                </span>

                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-sm text-ink">
                      {row.description || category?.name || 'Sem descrição'}
                    </span>
                    {row.installment_total && (
                      <Badge tone="neutral">
                        {row.installment_no}/{row.installment_total}
                      </Badge>
                    )}
                    {isTransfer && <Badge tone="good">Pagamento</Badge>}
                  </p>
                  <p className="truncate text-xs text-ink-3">
                    {formatDate(row.occurred_on)}
                    {category ? ` · ${category.name}` : ''}
                  </p>
                </div>

                <span
                  className={cn(
                    'tabular shrink-0 text-sm font-medium',
                    row.type === 'expense' ? 'text-ink' : 'text-income-ink'
                  )}
                >
                  {row.type === 'expense' ? '' : '− '}
                  {formatCurrency(Number(row.amount))}
                </span>

                <span className="flex w-8 shrink-0 justify-end">
                  {row.installment_group && (
                    <IconButton
                      label="Excluir compra parcelada"
                      className="opacity-0 transition-opacity duration-150 group-hover:opacity-100 focus-visible:opacity-100"
                      onClick={() => onDeleteSeries(row)}
                    >
                      <Trash2 className="size-4" />
                    </IconButton>
                  )}
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}
