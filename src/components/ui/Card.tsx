import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'

interface CardProps {
  className?: string
  children: ReactNode
}

export function Card({ className, children }: CardProps) {
  return (
    <section
      className={cn(
        'rounded-xl border border-line bg-surface shadow-[var(--shadow-card)]',
        className
      )}
    >
      {children}
    </section>
  )
}

interface CardHeaderProps {
  title: string
  description?: string
  action?: ReactNode
}

export function CardHeader({ title, description, action }: CardHeaderProps) {
  return (
    // flex-wrap para que um grupo de botões largo desça em vez de espremer o
    // título em três linhas na largura de um celular.
    <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
      <div className="min-w-0">
        <h2 className="text-sm font-semibold text-ink">{title}</h2>
        {description && <p className="mt-0.5 text-xs text-ink-3">{description}</p>}
      </div>
      {action}
    </header>
  )
}
