import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDownLeft, ArrowUpRight, PiggyBank, Receipt, Repeat, Scale } from 'lucide-react'
import { useData } from '../context/DataContext'
import { useDashboard } from '../hooks/useDashboard'
import { Card, CardHeader } from '../components/ui/Card'
import { EmptyState, ErrorNotice, Skeleton } from '../components/ui/Feedback'
import { MonthNav, PageHeader } from '../components/ui/PageHeader'
import { RateTile, StatTile } from '../components/ui/StatTile'
import { MonthlyTrendChart } from '../components/charts/MonthlyTrendChart'
import { CategoryBreakdown } from '../components/charts/CategoryBreakdown'
import { BudgetRow } from '../components/BudgetRow'
import { formatCurrency, formatDateShort, startOfMonth } from '../lib/format'
import { categoryIcon } from '../lib/icons'

export function Dashboard() {
  const [month, setMonth] = useState(() => startOfMonth(new Date()))
  const { categories, categoryById } = useData()

  const lookup = useMemo(
    () => new Map(categories.map((c) => [c.id, { name: c.name, color: c.color }])),
    [categories]
  )

  const {
    loading,
    error,
    income,
    expense,
    balance,
    savingsRate,
    previousBalance,
    trend,
    topCategories,
    recent,
    budgets,
    pendingRecurring,
  } = useDashboard(month, lookup)

  const hasActivity = income > 0 || expense > 0

  return (
    <>
      <PageHeader title="Dashboard" description="Resumo do mês selecionado.">
        <MonthNav month={month} onChange={setMonth} />
      </PageHeader>

      {error && (
        <div className="mb-4">
          <ErrorNotice message={error} />
        </div>
      )}

      {!loading && pendingRecurring.count > 0 && (
        <Link
          to="/fixas"
          className="mb-4 flex items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3 shadow-[var(--shadow-card)] transition-colors hover:bg-elevated"
        >
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-ink">
            <Repeat aria-hidden className="size-4" />
          </span>
          <span className="min-w-0 flex-1 text-sm text-ink-2">
            <strong className="font-medium text-ink">
              {pendingRecurring.count}{' '}
              {pendingRecurring.count === 1 ? 'lançamento fixo' : 'lançamentos fixos'}
            </strong>{' '}
            ainda não {pendingRecurring.count === 1 ? 'lançado' : 'lançados'} neste mês
            <span className="tabular"> ({formatCurrency(pendingRecurring.net)})</span>.
          </span>
          <span className="shrink-0 text-xs font-medium text-brand-ink">Revisar</span>
        </Link>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile label="Receitas" value={income} tone="income" icon={ArrowUpRight} loading={loading} />
        <StatTile label="Despesas" value={expense} tone="expense" icon={ArrowDownLeft} loading={loading} />
        <StatTile
          label="Saldo"
          value={balance}
          icon={Scale}
          previous={previousBalance}
          loading={loading}
        />
        <RateTile label="Taxa de economia" rate={savingsRate} loading={loading} />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Evolução" description="Receitas e despesas dos últimos 6 meses." />
          <div className="p-5">
            {loading ? <Skeleton className="h-64 w-full" /> : <MonthlyTrendChart data={trend} />}
          </div>
        </Card>

        <Card>
          <CardHeader title="Despesas por categoria" />
          <div className="p-5">
            {loading ? (
              <div className="flex flex-col gap-4">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-8 w-full" />
                ))}
              </div>
            ) : topCategories.length === 0 ? (
              <EmptyState
                icon={Receipt}
                title="Nenhuma despesa"
                description="Lance uma despesa para ver a distribuição por categoria."
              />
            ) : (
              <CategoryBreakdown data={topCategories} />
            )}
          </div>
        </Card>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader
            title="Últimas transações"
            action={
              <Link to="/transacoes" className="text-xs font-medium text-brand-ink hover:underline">
                Ver todas
              </Link>
            }
          />
          {loading ? (
            <div className="flex flex-col gap-3 p-5">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : recent.length === 0 ? (
            <EmptyState
              icon={Receipt}
              title="Nada por aqui"
              description={
                hasActivity
                  ? 'Nenhuma transação neste mês.'
                  : 'Comece lançando sua primeira receita ou despesa.'
              }
            />
          ) : (
            <ul className="divide-y divide-line">
              {recent.map((tx) => {
                const category = categoryById(tx.category_id)
                const Icon = categoryIcon(category?.icon ?? 'tag')
                const isIncome = tx.type === 'income'
                return (
                  <li key={tx.id} className="flex items-center gap-3 px-5 py-3">
                    <span
                      className="flex size-8 shrink-0 items-center justify-center rounded-lg"
                      style={{ backgroundColor: `${category?.color ?? '#767570'}1f` }}
                    >
                      <Icon
                        aria-hidden
                        className="size-4"
                        style={{ color: category?.color ?? '#767570' }}
                      />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm text-ink">
                        {tx.description || category?.name || 'Sem descrição'}
                      </span>
                      <span className="block text-xs text-ink-3">
                        {formatDateShort(tx.occurred_on)}
                        {category ? ` · ${category.name}` : ''}
                      </span>
                    </span>
                    <span
                      className={`tabular shrink-0 text-sm font-medium ${
                        isIncome ? 'text-income-ink' : 'text-expense-ink'
                      }`}
                    >
                      {isIncome ? '+' : '−'} {formatCurrency(Number(tx.amount))}
                    </span>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader
            title="Orçamentos"
            action={
              <Link to="/orcamentos" className="text-xs font-medium text-brand-ink hover:underline">
                Gerenciar
              </Link>
            }
          />
          <div className="p-5">
            {loading ? (
              <div className="flex flex-col gap-4">
                {Array.from({ length: 3 }).map((_, i) => (
                  <Skeleton key={i} className="h-10 w-full" />
                ))}
              </div>
            ) : budgets.length === 0 ? (
              <EmptyState
                icon={PiggyBank}
                title="Sem orçamentos"
                description="Defina um teto de gastos por categoria para acompanhar aqui."
              />
            ) : (
              <ul className="flex flex-col gap-4">
                {budgets.slice(0, 5).map((item) => (
                  <li key={item.budget.id}>
                    <BudgetRow item={item} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Card>
      </div>
    </>
  )
}
