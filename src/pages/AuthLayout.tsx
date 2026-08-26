import type { ReactNode } from 'react'
import { PiggyBank, ShieldCheck, TrendingUp, Wallet } from 'lucide-react'

const HIGHLIGHTS = [
  { icon: Wallet, title: 'Contas separadas', text: 'Acompanhe o saldo de cada conta e cartão.' },
  { icon: TrendingUp, title: 'Evolução mensal', text: 'Veja para onde o dinheiro foi nos últimos meses.' },
  { icon: ShieldCheck, title: 'Só seus dados', text: 'Cada conta enxerga apenas os próprios lançamentos.' },
]

interface Props {
  title: string
  subtitle: string
  children: ReactNode
}

export function AuthLayout({ title, subtitle, children }: Props) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-sm">
          <span className="mb-8 flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-lg bg-brand-solid text-white">
              <PiggyBank className="size-4" />
            </span>
            <span className="text-sm font-semibold text-ink">Gestão Financeira</span>
          </span>

          <h1 className="text-2xl font-semibold tracking-tight text-ink">{title}</h1>
          <p className="mt-1 mb-6 text-sm text-ink-3">{subtitle}</p>

          {children}
        </div>
      </div>

      <div className="hidden flex-col justify-center gap-8 border-l border-line bg-surface px-12 lg:flex">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-ink">
            Suas finanças, sem planilha.
          </h2>
          <p className="mt-1 text-sm text-ink-3">
            Lance receitas e despesas, defina orçamentos e acompanhe o resultado do mês.
          </p>
        </div>
        <ul className="flex flex-col gap-5">
          {HIGHLIGHTS.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-ink">
                <Icon aria-hidden className="size-4" />
              </span>
              <span>
                <span className="block text-sm font-medium text-ink">{title}</span>
                <span className="block text-sm text-ink-3">{text}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
