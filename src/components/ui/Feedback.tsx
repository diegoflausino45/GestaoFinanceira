import type { ComponentType, ReactNode } from 'react'
import { cn } from '../../lib/cn'

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-md bg-elevated', className)} aria-hidden />
}

interface EmptyStateProps {
  icon: ComponentType<{ className?: string }>
  title: string
  description: string
  action?: ReactNode
}

export function EmptyState({ icon: Icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-6 py-14 text-center">
      <span className="flex size-11 items-center justify-center rounded-full bg-elevated text-ink-3">
        <Icon className="size-5" />
      </span>
      <div>
        <p className="text-sm font-medium text-ink">{title}</p>
        <p className="mx-auto mt-1 max-w-sm text-sm text-ink-3">{description}</p>
      </div>
      {action}
    </div>
  )
}

type BadgeTone = 'neutral' | 'income' | 'expense' | 'good' | 'warn' | 'crit'

const TONES: Record<BadgeTone, string> = {
  neutral: 'bg-elevated text-ink-2',
  income: 'bg-elevated text-income-ink',
  expense: 'bg-elevated text-expense-ink',
  good: 'bg-elevated text-income-ink',
  warn: 'bg-elevated text-ink',
  crit: 'bg-elevated text-crit',
}

export function Badge({
  tone = 'neutral',
  children,
}: {
  tone?: BadgeTone
  children: ReactNode
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium',
        TONES[tone]
      )}
    >
      {children}
    </span>
  )
}

export function ErrorNotice({ message }: { message: string }) {
  return (
    <p role="alert" className="rounded-lg border border-crit/30 bg-crit/5 px-3 py-2 text-sm text-crit">
      {message}
    </p>
  )
}
