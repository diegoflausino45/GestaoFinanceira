import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  ArrowLeftRight,
  CreditCard,
  Ellipsis,
  HandCoins,
  LayoutDashboard,
  LogOut,
  PiggyBank,
  Repeat,
  Shapes,
  Wallet,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { IconButton } from './ui/Button'
import { ThemeSwitch } from './ui/ThemeSwitch'
import { Modal } from './ui/Modal'
import { cn } from '../lib/cn'

/**
 * Ordem da sidebar no desktop. `primary` marca os quatro que ganham lugar na
 * barra inferior do celular; os outros ficam atrás do botão "Mais", que é o
 * quinto ícone. Trocar quem aparece embaixo é mexer só nessa flag — nenhuma
 * tela deixa de ser alcançável de um jeito ou de outro.
 */
const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true, primary: true },
  { to: '/transacoes', label: 'Transações', icon: ArrowLeftRight, end: false, primary: true },
  { to: '/fixas', label: 'Lançamentos fixos', icon: Repeat, end: false, primary: false },
  { to: '/orcamentos', label: 'Orçamentos', icon: PiggyBank, end: false, primary: true },
  { to: '/contas', label: 'Contas', icon: Wallet, end: false, primary: false },
  { to: '/cartoes', label: 'Cartões', icon: CreditCard, end: false, primary: true },
  { to: '/emprestimos', label: 'Empréstimos', icon: HandCoins, end: false, primary: false },
  { to: '/categorias', label: 'Categorias', icon: Shapes, end: false, primary: false },
]

const PRIMARY = NAV.filter((item) => item.primary)
const SECONDARY = NAV.filter((item) => !item.primary)

export function AppShell() {
  const { user, signOut } = useAuth()
  const [moreOpen, setMoreOpen] = useState(false)
  const location = useLocation()

  // Navegar fecha a folha — senão ela cobriria a página que acabou de abrir.
  useEffect(() => {
    setMoreOpen(false)
  }, [location.pathname])

  // Estando numa tela secundária, o "Mais" acende: a barra nunca fica sem
  // nenhum item ativo, o que faria parecer que a página está fora do app.
  const moreActive = SECONDARY.some(
    (item) => location.pathname === item.to || location.pathname.startsWith(`${item.to}/`)
  )

  // From lg up the shell is exactly one viewport tall and does not scroll:
  // the content column does, so the sidebar stays put.
  return (
    <div className="min-h-screen lg:grid lg:h-screen lg:grid-cols-[15rem_1fr] lg:overflow-hidden">
      <aside className="hidden flex-col border-r border-line bg-surface lg:flex">
        <div className="flex h-14 items-center border-b border-line px-4">
          <BrandMark />
        </div>

        <nav aria-label="Seções" className="flex-1 overflow-y-auto p-3">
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
          <UserRow email={user?.email} onSignOut={signOut} />
        </div>
      </aside>

      <div className="flex min-w-0 flex-col lg:min-h-0 lg:overflow-y-auto">
        <header className="sticky top-0 z-20 flex h-14 items-center border-b border-line bg-surface px-4 lg:hidden">
          <BrandMark />
        </header>

        {/* A barra inferior é fixa e flutua por cima: o padding devolve o espaço
            que ela cobre, mais a faixa do indicador de home no iPhone. */}
        <main className="min-w-0 flex-1 px-4 pt-6 pb-[calc(5.5rem+env(safe-area-inset-bottom))] sm:px-6 lg:px-8 lg:pt-6 lg:pb-6">
          <Outlet />
        </main>
      </div>

      <nav
        aria-label="Seções"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <ul className="grid grid-cols-5">
          {PRIMARY.map(({ to, label, icon: Icon, end }) => (
            <li key={to}>
              <NavLink to={to} end={end} className={TAB}>
                {({ isActive }) => <TabContent icon={Icon} label={label} active={isActive} />}
              </NavLink>
            </li>
          ))}
          <li>
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={moreOpen}
              className={cn(TAB, 'w-full')}
            >
              <TabContent icon={Ellipsis} label="Mais" active={moreActive || moreOpen} />
            </button>
          </li>
        </ul>
      </nav>

      <Modal
        open={moreOpen}
        onClose={() => setMoreOpen(false)}
        title="Mais"
        placement="bottom"
      >
        <ul className="flex flex-col gap-1">
          {SECONDARY.map(({ to, label, icon: Icon, end }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={end}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium',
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

        <div className="mt-4 border-t border-line pt-4">
          <ThemeSwitch />
          <UserRow email={user?.email} onSignOut={signOut} />
        </div>
      </Modal>
    </div>
  )
}

const TAB = 'flex h-16 flex-col items-center justify-center gap-1 px-1'

function TabContent({
  icon: Icon,
  label,
  active,
}: {
  icon: typeof LayoutDashboard
  label: string
  active: boolean
}) {
  return (
    <>
      {/* A pílula repete o tratamento de ativo da sidebar, para que a cor não
          seja a única coisa separando o item selecionado dos outros. */}
      <span
        className={cn(
          'flex h-7 w-12 items-center justify-center rounded-full transition-colors duration-150',
          active ? 'bg-brand-soft text-brand-ink' : 'text-ink-3'
        )}
      >
        <Icon aria-hidden className="size-5" />
      </span>
      <span
        className={cn(
          'w-full truncate text-center text-[10px] font-medium',
          active ? 'text-brand-ink' : 'text-ink-3'
        )}
      >
        {label}
      </span>
    </>
  )
}

function BrandMark() {
  return (
    <span className="flex items-center gap-2">
      <span className="flex size-7 items-center justify-center rounded-lg bg-brand-solid text-white">
        <PiggyBank aria-hidden className="size-4" />
      </span>
      <span className="text-sm font-semibold text-ink">Gestão Financeira</span>
    </span>
  )
}

function UserRow({ email, onSignOut }: { email?: string; onSignOut: () => void }) {
  return (
    <div className="mt-3 flex items-center gap-2 rounded-lg px-1 py-1">
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-elevated text-xs font-semibold text-ink-2">
        {(email ?? '?').charAt(0).toUpperCase()}
      </span>
      <span className="min-w-0 flex-1 truncate text-xs text-ink-3" title={email}>
        {email}
      </span>
      <IconButton label="Sair" onClick={onSignOut}>
        <LogOut className="size-4" />
      </IconButton>
    </div>
  )
}
