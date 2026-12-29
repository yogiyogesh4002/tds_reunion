import crypto from 'node:crypto'
import type { VercelRequest, VercelResponse } from '@vercel/node'
import { requireEnv } from './google.js'

const COOKIE_NAME = 'gtm_session'
const SESSION_HOURS = 12

/**
 * A signed, HTTP-only session cookie. There is no database here, so the cookie
 * carries its own expiry and an HMAC over it; nothing stateful is needed and
 * the value cannot be forged without SESSION_SECRET.
 */
function sign(payload: string): string {
  return crypto
    .createHmac('sha256', requireEnv('SESSION_SECRET'))
    .update(payload)
    .digest('base64url')
}

export function createSessionCookie(email: string): string {
  const expiresAt = Date.now() + SESSION_HOURS * 60 * 60 * 1000
  const payload = Buffer.from(JSON.stringify({ email, expiresAt })).toString('base64url')
  const value = `${payload}.${sign(payload)}`
  const maxAge = SESSION_HOURS * 60 * 60

  return [
    `${COOKIE_NAME}=${value}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Secure',
    `Max-Age=${maxAge}`,
  ].join('; ')
}

export function clearSessionCookie(): string {
  return `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=0`
}

export function readSession(req: VercelRequest): { email: string } | null {
  const header = req.headers.cookie
  if (!header) return null

  const raw = header
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${COOKIE_NAME}=`))
    ?.slice(COOKIE_NAME.length + 1)

  if (!raw) return null

  const [payload, signature] = raw.split('.')
  if (!payload || !signature) return null

  const expected = sign(payload)
  // Constant-time compare, so the signature cannot be guessed byte by byte.
  if (
    expected.length !== signature.length ||
    !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature))
  ) {
    return null
  }

  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString()) as {
      email: string
      expiresAt: number
    }
    if (data.expiresAt < Date.now()) return null
    return { email: data.email }
  } catch {
    return null
  }
}

/** Guard for every organiser-only endpoint. Returns false once it has replied. */
export function requireAdmin(req: VercelRequest, res: VercelResponse): boolean {
  if (readSession(req)) return true
  res.status(401).json({ error: 'Please sign in again.' })
  return false
}

/** Timing-safe credential check against the configured organiser account. */
export function verifyCredentials(email: string, password: string): boolean {
  const expectedEmail = requireEnv('ADMIN_EMAIL').trim().toLowerCase()
  const expectedPassword = requireEnv('ADMIN_PASSWORD')

  const emailBuf = Buffer.from(email.trim().toLowerCase().padEnd(128).slice(0, 128))
  const expectedEmailBuf = Buffer.from(expectedEmail.padEnd(128).slice(0, 128))
  const passBuf = Buffer.from(password.padEnd(128).slice(0, 128))
  const expectedPassBuf = Buffer.from(expectedPassword.padEnd(128).slice(0, 128))

  const emailOk = crypto.timingSafeEqual(emailBuf, expectedEmailBuf)
  const passOk = crypto.timingSafeEqual(passBuf, expectedPassBuf)
  return emailOk && passOk
}
