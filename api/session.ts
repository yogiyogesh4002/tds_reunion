import type { VercelRequest, VercelResponse } from '@vercel/node'
import {
  clearSessionCookie,
  createSessionCookie,
  readSession,
  verifyCredentials,
} from './_lib/auth.js'
import { clientKey, rateLimited } from './_lib/validate.js'

/**
 * GET    — who is signed in, if anyone
 * POST   — sign in
 * DELETE — sign out
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method === 'GET') {
    const session = readSession(req)
    return res.status(200).json({ email: session?.email ?? null })
  }

  if (req.method === 'DELETE') {
    res.setHeader('Set-Cookie', clearSessionCookie())
    return res.status(200).json({ ok: true })
  }

  if (req.method === 'POST') {
    // Slows down anyone guessing the organiser's password.
    if (rateLimited(`login:${clientKey(req)}`)) {
      return res.status(429).json({ error: 'Too many attempts. Please wait and try again.' })
    }

    const { email, password } = (req.body ?? {}) as { email?: string; password?: string }
    if (!email || !password) {
      return res.status(400).json({ error: 'Please enter your email and password.' })
    }

    try {
      if (!verifyCredentials(email, password)) {
        return res.status(401).json({ error: 'That email or password did not work.' })
      }
    } catch (error) {
      console.error('login misconfigured', error)
      return res.status(500).json({ error: 'The server is not configured yet.' })
    }

    res.setHeader('Set-Cookie', createSessionCookie(email.trim().toLowerCase()))
    return res.status(200).json({ ok: true, email: email.trim().toLowerCase() })
  }

  return res.status(405).json({ error: 'Method not allowed' })
}
