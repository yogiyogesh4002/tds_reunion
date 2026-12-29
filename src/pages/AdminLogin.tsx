import { useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { FullPageLoader } from '@/components/ui/Spinner'
import { useAuth } from '@/hooks/useAuth'

export default function AdminLogin() {
  const { email: signedInAs, loading, signIn } = useAuth()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  if (loading) return <FullPageLoader label="Please wait…" />
  if (signedInAs) {
    const to = (location.state as { from?: string } | null)?.from ?? '/admin/photos'
    return <Navigate to={to} replace />
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    setError(null)
    const { error: signInError } = await signIn(email.trim(), password)
    if (signInError) setError(signInError)
    setSubmitting(false)
  }

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-xl items-center px-4">
      <Card stripe className="w-full">
        <h1 className="mb-2 font-display text-3xl font-extrabold text-navy-900">
          Organiser sign in
        </h1>
        <p className="mb-8 text-lg text-navy-700">
          Only the event organiser signs in here. Guests never do.
        </p>

        <form onSubmit={handleSubmit} className="space-y-6" noValidate>
          <Input
            label="Email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Input
            label="Password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={error ?? undefined}
          />
          <Button type="submit" fullWidth disabled={submitting || !email || !password}>
            {submitting ? 'Signing in…' : 'Sign in'}
          </Button>
        </form>
      </Card>
    </div>
  )
}
