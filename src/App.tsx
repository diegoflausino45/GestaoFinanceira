import { Suspense, lazy } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { AuthProvider } from './context/AuthContext'
import { ThemeProvider } from './context/ThemeContext'
import { ToastProvider } from './context/ToastContext'
import { DataProvider } from './context/DataContext'
import { ProtectedRoute } from './components/ProtectedRoute'
import { AppShell } from './components/AppShell'
import { Login } from './pages/Login'
import { Register } from './pages/Register'

// Split per route so the charting library only loads with the dashboard.
const Dashboard = lazy(() => import('./pages/Dashboard').then((m) => ({ default: m.Dashboard })))
const Transactions = lazy(() =>
  import('./pages/Transactions').then((m) => ({ default: m.Transactions }))
)
const Recurring = lazy(() => import('./pages/Recurring').then((m) => ({ default: m.Recurring })))
const Budgets = lazy(() => import('./pages/Budgets').then((m) => ({ default: m.Budgets })))
const Accounts = lazy(() => import('./pages/Accounts').then((m) => ({ default: m.Accounts })))
const Cards = lazy(() => import('./pages/Cards').then((m) => ({ default: m.Cards })))
const Loans = lazy(() => import('./pages/Loans').then((m) => ({ default: m.Loans })))
const Categories = lazy(() => import('./pages/Categories').then((m) => ({ default: m.Categories })))

function RouteFallback() {
  return (
    <div className="flex min-h-64 items-center justify-center">
      <Loader2 aria-label="Carregando" className="size-5 animate-spin text-ink-3" />
    </div>
  )
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <BrowserRouter>
          <AuthProvider>
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route path="/registrar" element={<Register />} />
              <Route
                element={
                  <ProtectedRoute>
                    <DataProvider>
                      <AppShell />
                    </DataProvider>
                  </ProtectedRoute>
                }
              >
                <Route
                  path="/"
                  element={
                    <Suspense fallback={<RouteFallback />}>
                      <Dashboard />
                    </Suspense>
                  }
                />
                <Route
                  path="/transacoes"
                  element={
                    <Suspense fallback={<RouteFallback />}>
                      <Transactions />
                    </Suspense>
                  }
                />
                <Route
                  path="/fixas"
                  element={
                    <Suspense fallback={<RouteFallback />}>
                      <Recurring />
                    </Suspense>
                  }
                />
                <Route
                  path="/orcamentos"
                  element={
                    <Suspense fallback={<RouteFallback />}>
                      <Budgets />
                    </Suspense>
                  }
                />
                <Route
                  path="/contas"
                  element={
                    <Suspense fallback={<RouteFallback />}>
                      <Accounts />
                    </Suspense>
                  }
                />
                <Route
                  path="/cartoes"
                  element={
                    <Suspense fallback={<RouteFallback />}>
                      <Cards />
                    </Suspense>
                  }
                />
                <Route
                  path="/emprestimos"
                  element={
                    <Suspense fallback={<RouteFallback />}>
                      <Loans />
                    </Suspense>
                  }
                />
                <Route
                  path="/categorias"
                  element={
                    <Suspense fallback={<RouteFallback />}>
                      <Categories />
                    </Suspense>
                  }
                />
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </AuthProvider>
        </BrowserRouter>
      </ToastProvider>
    </ThemeProvider>
  )
}
