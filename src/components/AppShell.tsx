import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  ArrowLeftRight,
  LayoutDashboard,
  LogOut,
  Menu,
  Monitor,
  Moon,
  PiggyBank,
  Repeat,
  Shapes,
  Sun,
  Wallet,
  X,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import { IconButton } from './ui/Button'
import { cn } from '../lib/cn'

const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/transacoes', label: 'Transações', icon: ArrowLeftRight, end: false },
  { to: '/fixas', label: 'Lançamentos fixos', icon: Repeat, end: false },
  { to: '/orcamentos', label: 'Orçamentos', icon: PiggyBank, end: false },
  { to: '/contas', label: 'Contas', icon: Wallet, end: false },
  { to: '/categorias', label: 'Categorias', icon: Shapes, end: false },
]

const THEME_OPTIONS = [
  { value: 'light', label: 'Claro', icon: Sun },
  { value: 'dark', label: 'Escuro', icon: Moon },
  { value: 'system', label: 'Sistema', icon: Monitor },
] as const

export function AppShell() {
  const { user, signOut } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)
  const location = useLocation()

  // A tap on a nav item should not leave the drawer covering the page it opened.
  useEffect(() => {
    setMenuOpen(false)
  }, [location.pathname])

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[15rem_1fr]">
      {menuOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
          onClick={() => setMenuOpen(false)}
          aria-hidden
        />
      )}

      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex w-60 flex-col border-r border-line bg-surface',
          'transition-transform duration-200 lg:static lg:translate-x-0',
          menuOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        <div className="flex h-14 items-center justify-between gap-2 border-b border-line px-4">
          <span className="flex items-center gap-2">
            <span className="flex size-7 items-center justify-center rounded-lg bg-brand-solid text-white">
              <PiggyBank className="size-4" />
            </span>
            <span className="text-sm font-semibold text-ink">Gestão Financeira</span>
          </span>
          <IconButton label="Fechar menu" className="lg:hidden" onClick={() => setMenuOpen(false)}>
            <X className="size-4" />
          </IconButton>
        </div>

        <nav className="flex-1 overflow-y-auto p-3">
          <ul className="flex flex-col gap-1">
            {NAV.map(({ to, label, icon: Icon, end }) => (
              <li key={to}>
                <NavLink
                  to={to}
                  end={end}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium',
                      'transition-colors duration-150',
                      isActive
                        ? 'bg-brand-soft text-brand-ink'
                        : 'text-ink-2 hover:bg-elevated hover:text-ink'
                    )
                  }
                >
                  <Icon aria-hidden className="size-4 shrink-0" />
                  {label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="border-t border-line p-3">
          <ThemeSwitch />
          <div className="mt-3 flex items-center gap-2 rounded-lg px-1 py-1">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-elevated text-xs font-semibold text-ink-2">
              {(user?.email ?? '?').charAt(0).toUpperCase()}
            </span>
            <span className="min-w-0 flex-1 truncate text-xs text-ink-3" title={user?.email}>
              {user?.email}
            </span>
            <IconButton label="Sair" onClick={signOut}>
              <LogOut className="size-4" />
            </IconButton>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-line bg-surface px-4 lg:hidden">
          <IconButton label="Abrir menu" onClick={() => setMenuOpen(true)}>
            <Menu className="size-5" />
          </IconButton>
          <span className="text-sm font-semibold text-ink">Gestão Financeira</span>
        </header>

        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

function ThemeSwitch() {
  const { preference, setPreference } = useTheme()

  return (
    <div
      role="radiogroup"
      aria-label="Tema"
      className="grid grid-cols-3 gap-1 rounded-lg bg-elevated p-1"
    >
      {THEME_OPTIONS.map(({ value, label, icon: Icon }) => {
        const selected = preference === value
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={selected}
            title={label}
            onClick={() => setPreference(value)}
            className={cn(
              'flex items-center justify-center rounded-md py-1.5 transition-colors duration-150',
              selected ? 'bg-surface text-ink shadow-[var(--shadow-card)]' : 'text-ink-3 hover:text-ink'
            )}
          >
            <Icon aria-hidden className="size-4" />
            <span className="sr-only">{label}</span>
          </button>
        )
      })}
    </div>
  )
}
