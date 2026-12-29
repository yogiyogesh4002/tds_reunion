import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import * as api from '@/lib/api'

interface AuthValue {
  email: string | null
  loading: boolean
  signIn: (email: string, password: string) => Promise<{ error: string | null }>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthValue | null>(null)

/**
 * The organiser's session lives in an HTTP-only cookie set by the server, so
 * nothing sensitive is reachable from JavaScript. This only tracks who is in.
 */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [email, setEmail] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    api
      .fetchSession()
      .then((s) => active && setEmail(s.email))
      .catch(() => active && setEmail(null))
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
  }, [])

  const signIn = useCallback(async (e: string, password: string) => {
    try {
      const result = await api.signIn(e, password)
      setEmail(result.email)
      return { error: null }
    } catch (err) {
      return { error: (err as Error).message }
    }
  }, [])

  const signOut = useCallback(async () => {
    await api.signOut().catch(() => undefined)
    setEmail(null)
  }, [])

  const value = useMemo<AuthValue>(
    () => ({ email, loading, signIn, signOut }),
    [email, loading, signIn, signOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
