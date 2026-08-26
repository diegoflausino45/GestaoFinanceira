import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { AuthLayout } from './AuthLayout'
import { Button } from '../components/ui/Button'
import { Field, TextInput } from '../components/ui/Field'
import { ErrorNotice } from '../components/ui/Feedback'

export function Login() {
  const { signIn } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setLoading(true)
    setError(null)

    const { error } = await signIn(email, password)
    setLoading(false)

    if (error) {
      setError(
        error === 'Invalid login credentials'
          ? 'Email ou senha incorretos.'
          : error === 'Email not confirmed'
            ? 'Confirme seu email antes de entrar. Verifique sua caixa de entrada.'
            : error
      )
      return
    }

    navigate('/')
  }

  return (
    <AuthLayout title="Entrar" subtitle="Acesse sua conta para continuar.">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {error && <ErrorNotice message={error} />}

        <Field label="Email">
          {(id) => (
            <TextInput
              id={id}
              type="email"
              required
              autoComplete="email"
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          )}
        </Field>

        <Field label="Senha">
          {(id) => (
            <TextInput
              id={id}
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          )}
        </Field>

        <Button type="submit" loading={loading} className="mt-1 w-full">
          Entrar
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
