import type { ReactNode } from 'react'
import { PiggyBank, ShieldCheck, TrendingUp, Wallet } from 'lucide-react'
import { ThemeSwitch } from '../components/ui/ThemeSwitch'
import { formatCurrency } from '../lib/format'

const HIGHLIGHTS = [
  { icon: Wallet, title: 'Contas separadas', text: 'Acompanhe o saldo de cada conta e cartão.' },
  { icon: TrendingUp, title: 'Evolução mensal', text: 'Veja para onde o dinheiro foi nos últimos meses.' },
  { icon: ShieldCheck, title: 'Só seus dados', text: 'Cada conta enxerga apenas os próprios lançamentos.' },
]

/**
 * Amostra ilustrativa do dashboard: mostra o produto antes do login sem
 * prometer número nenhum. É decorativa, então fica fora da árvore de
 * acessibilidade — quem usa leitor de tela ouve os destaques, não valores falsos.
 */
const PREVIEW_INCOME = 8240
const PREVIEW_EXPENSE = 4510
const PREVIEW_MONTHS = [
  { label: 'Mar', income: 0.62, expense: 0.44 },
  { label: 'Abr', income: 0.58, expense: 0.5 },
  { label: 'Mai', income: 0.71, expense: 0.46 },
  { label: 'Jun', income: 0.64, expense: 0.39 },
  { label: 'Jul', income: 0.76, expense: 0.55 },
  { label: 'Ago', income: 0.92, expense: 0.5 },
]

interface Props {
  title: string
  subtitle: string
  children: ReactNode
}

export function AuthLayout({ title, subtitle, children }: Props) {
  return (
    <div className="relative grid min-h-screen lg:grid-cols-2">
      {/* Trocar o tema antes de entrar: depois do login o controle vive na sidebar. */}
      <div className="absolute top-4 right-4 z-10">
        <ThemeSwitch />
      </div>

      <div className="flex items-center justify-center px-4 py-12 sm:px-8">
        <div className="w-full max-w-sm">
          <span className="mb-6 flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-xl bg-brand-solid text-white shadow-[var(--shadow-card)]">
              <PiggyBank aria-hidden className="size-5" />
            </span>
            <span className="text-base font-semibold tracking-tight text-ink">
              Gestão Financeira
            </span>
          </span>

          <div className="rounded-2xl border border-line bg-surface p-6 shadow-[var(--shadow-card)] sm:p-7">
            <h1 className="text-xl font-semibold tracking-tight text-ink">{title}</h1>
            <p className="mt-1 mb-6 text-sm text-ink-3">{subtitle}</p>

            {children}
          </div>

          <p className="mt-6 text-center text-xs text-ink-3 lg:hidden">
            Receitas, despesas, orçamentos e a evolução do mês — sem planilha.
          </p>
        </div>
      </div>

      <div
        className="relative hidden flex-col justify-center overflow-hidden border-l border-line px-12 lg:flex"
        style={{ backgroundImage: 'linear-gradient(155deg, var(--c-brand-soft), var(--c-canvas) 62%)' }}
      >
        <div
          aria-hidden
          className="pointer-events-none absolute -top-32 -right-24 size-80 rounded-full bg-brand/10 blur-3xl"
        />

        <div className="relative flex max-w-md flex-col gap-8">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-balance text-ink">
              Suas finanças, sem planilha.
            </h2>
            <p className="mt-2 text-sm text-ink-3">
              Lance receitas e despesas, defina orçamentos e acompanhe o resultado do mês.
            </p>
          </div>

          <DashboardPreview />

          <ul className="flex flex-col gap-5">
            {HIGHLIGHTS.map(({ icon: Icon, title: itemTitle, text }) => (
              <li key={itemTitle} className="flex gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-ink">
                  <Icon aria-hidden className="size-4" />
                </span>
                <span>
                  <span className="block text-sm font-medium text-ink">{itemTitle}</span>
                  <span className="block text-sm text-ink-3">{text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}

function DashboardPreview() {
  return (
    <div
      aria-hidden
      className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-pop)]"
    >
      <div className="flex items-baseline justify-between">
        <span className="text-xs font-medium text-ink-3">Saldo do mês</span>
        <span className="text-xs text-ink-3">Agosto</span>
      </div>
      <p className="mt-0.5 text-2xl font-semibold tracking-tight text-ink">
        {formatCurrency(PREVIEW_INCOME - PREVIEW_EXPENSE)}
      </p>

      <div className="mt-5 flex items-end gap-2">
        {PREVIEW_MONTHS.map(({ label, income, expense }) => (
          <div key={label} className="flex flex-1 flex-col items-center gap-1.5">
            <div className="flex h-16 w-full items-end justify-center gap-1">
              <span
                className="w-2 rounded-t-sm bg-income"
                style={{ height: `${income * 100}%` }}
              />
              <span
                className="w-2 rounded-t-sm bg-expense"
                style={{ height: `${expense * 100}%` }}
              />
            </div>
            <span className="text-[10px] text-ink-3">{label}</span>
          </div>
        ))}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 border-t border-line pt-3">
        <div>
          <span className="flex items-center gap-1.5 text-xs text-ink-3">
            <span className="size-2 rounded-full bg-income" />
            Receitas
          </span>
          <p className="tabular mt-0.5 text-sm font-medium text-income-ink">
            {formatCurrency(PREVIEW_INCOME)}
          </p>
        </div>
        <div>
          <span className="flex items-center gap-1.5 text-xs text-ink-3">
            <span className="size-2 rounded-full bg-expense" />
            Despesas
          </span>
          <p className="tabular mt-0.5 text-sm font-medium text-expense-ink">
            {formatCurrency(PREVIEW_EXPENSE)}
          </p>
        </div>
      </div>
    </div>
  )
}
