import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { Loader2, Mail } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { AuthLayout } from './AuthLayout'
import { Button } from '../components/ui/Button'
import { Field, PasswordInput, TextInput } from '../components/ui/Field'
import { ErrorNotice } from '../components/ui/Feedback'
import { authErrorMessage } from '../lib/authErrors'

const REMEMBERED_EMAIL = 'gf-last-email'

function readRememberedEmail(): string {
  try {
    return localStorage.getItem(REMEMBERED_EMAIL) ?? ''
  } catch {
    // Modo privado ou storage bloqueado: o login segue normalmente.
    return ''
  }
}

function rememberEmail(email: string, keep: boolean) {
  try {
    if (keep) localStorage.setItem(REMEMBERED_EMAIL, email)
    else localStorage.removeItem(REMEMBERED_EMAIL)
  } catch {
    // Idem: a preferência simplesmente não sobrevive à sessão.
  }
}

/**
 * A rota protegida guarda em `state.from` para onde o usuário ia. Só voltamos
 * para caminhos internos — um valor forjado nunca vira redirecionamento externo.
 */
function safeRedirect(from: unknown): string {
  if (typeof from !== 'string') return '/'
  if (!from.startsWith('/') || from.startsWith('//')) return '/'
  if (from === '/login' || from === '/registrar') return '/'
  return from
}

export function Login() {
  const { signIn, user, loading: sessionLoading } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const redirectTo = safeRedirect((location.state as { from?: unknown } | null)?.from)

  const [remembered] = useState(readRememberedEmail)
  const [email, setEmail] = useState(remembered)
  const [remember, setRemember] = useState(remembered !== '')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const emailRef = useRef<HTMLInputElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)

  // Quem volta já tem o email preenchido: o cursor começa na senha.
  useEffect(() => {
    if (sessionLoading || user) return
    const target = remembered ? passwordRef.current : emailRef.current
    target?.focus()
  }, [remembered, sessionLoading, user])

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setLoading(true)
    setError(null)

    const trimmed = email.trim()
    const { error } = await signIn(trimmed, password)

    if (error) {
      setLoading(false)
      setError(authErrorMessage(error))
      // Quase sempre é a senha digitada errado — deixa pronta para regravar.
      passwordRef.current?.focus()
      passwordRef.current?.select()
      return
    }

    rememberEmail(trimmed, remember)
    // Sem desligar o loading: a navegação acontece logo em seguida e um botão
    // voltando ao estado normal antes disso pisca à toa.
    navigate(redirectTo, { replace: true })
  }

  if (sessionLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 aria-label="Carregando" className="size-6 animate-spin text-ink-3" />
      </div>
    )
  }

  // Já autenticado (sessão restaurada ou aba paralela): não faz sentido pedir login.
  if (user) return <Navigate to={redirectTo} replace />

  return (
    <AuthLayout title="Entrar" subtitle="Acesse sua conta para continuar.">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {error && <ErrorNotice message={error} />}

        <Field label="Email">
          {(id) => (
            <TextInput
              id={id}
              ref={emailRef}
              type="email"
              icon={Mail}
              required
              autoComplete="email"
              placeholder="voce@email.com"
              aria-invalid={error ? true : undefined}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          )}
        </Field>

        <Field label="Senha">
          {(id) => (
            <PasswordInput
              id={id}
              ref={passwordRef}
              required
              autoComplete="current-password"
              placeholder="••••••••"
              aria-invalid={error ? true : undefined}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          )}
        </Field>

        <label className="flex w-fit items-center gap-2 text-sm text-ink-2 select-none">
          <input
            type="checkbox"
            checked={remember}
            onChange={(e) => setRemember(e.target.checked)}
            className="size-4 accent-[var(--c-brand-solid)]"
          />
          Lembrar meu email
        </label>

        <Button type="submit" loading={loading} className="mt-1 w-full">
          {loading ? 'Entrando…' : 'Entrar'}
        </Button>

        <p className="text-center text-sm text-ink-3">
          Não tem conta?{' '}
          <Link to="/registrar" className="font-medium text-brand-ink hover:underline">
            Criar conta
          </Link>
        </p>
      </form>
    </AuthLayout>
  )
}
