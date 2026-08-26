import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Mail, MailCheck } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { AuthLayout } from './AuthLayout'
import { Button } from '../components/ui/Button'
import { Field, PasswordInput, TextInput } from '../components/ui/Field'
import { ErrorNotice } from '../components/ui/Feedback'
import { authErrorMessage } from '../lib/authErrors'

const MIN_PASSWORD = 8

export function Register() {
  const { signUp } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()

    if (password.length < MIN_PASSWORD) {
      setError(`A senha precisa ter pelo menos ${MIN_PASSWORD} caracteres.`)
      return
    }
    if (password !== confirm) {
      setError('As senhas não conferem.')
      return
    }

    setLoading(true)
    setError(null)

    const { error } = await signUp(email, password)
    setLoading(false)

    if (error) {
      setError(authErrorMessage(error))
      return
    }

    setDone(true)
  }

  if (done) {
    return (
      <AuthLayout title="Confira seu email" subtitle="Falta um passo para ativar sua conta.">
        <div className="rounded-xl border border-line bg-surface p-5 text-center">
          <span className="mx-auto mb-3 flex size-11 items-center justify-center rounded-full bg-brand-soft text-brand-ink">
            <MailCheck aria-hidden className="size-5" />
          </span>
          <p className="text-sm text-ink">
            Enviamos um link de confirmação para <strong>{email}</strong>.
          </p>
          <p className="mt-1 text-sm text-ink-3">
            Abra o link e depois volte para entrar.
          </p>
          <Link
            to="/login"
            className="mt-4 inline-block text-sm font-medium text-brand-ink hover:underline"
          >
            Ir para o login
          </Link>
        </div>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout title="Criar conta" subtitle="Comece a organizar suas finanças.">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {error && <ErrorNotice message={error} />}

        <Field label="Email">
          {(id) => (
            <TextInput
              id={id}
              type="email"
              icon={Mail}
              required
              autoComplete="email"
              placeholder="voce@email.com"
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          )}
        </Field>

        <Field label="Senha" hint={`Mínimo de ${MIN_PASSWORD} caracteres.`}>
          {(id) => (
            <PasswordInput
              id={id}
              required
              minLength={MIN_PASSWORD}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          )}
        </Field>

        <Field label="Confirmar senha">
          {(id) => (
            <PasswordInput
              id={id}
              required
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
            />
          )}
        </Field>

        <Button type="submit" loading={loading} className="mt-1 w-full">
          Criar conta
        </Button>

        <p className="text-center text-sm text-ink-3">
          Já tem conta?{' '}
          <Link to="/login" className="font-medium text-brand-ink hover:underline">
            Entrar
          </Link>
        </p>
      </form>
    </AuthLayout>
  )
}
