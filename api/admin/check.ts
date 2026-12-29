import type { VercelRequest, VercelResponse } from '@vercel/node'
import { requireAdmin } from '../_lib/auth.js'
import { checkFolder } from '../_lib/google.js'

/**
 * A plain-language health check for the organiser: is the Google connection
 * working, and can the app actually see the Drive folder?
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireAdmin(req, res)) return

  const missing = [
    'GOOGLE_CLIENT_ID',
    'GOOGLE_CLIENT_SECRET',
    'GOOGLE_REFRESH_TOKEN',
    'DRIVE_FOLDER_ID',
  ].filter((name) => !process.env[name])

  if (missing.length > 0) {
    return res.status(200).json({
      ok: false,
      error: `Not configured yet. Missing: ${missing.join(', ')}`,
    })
  }

  try {
    const result = await checkFolder(process.env.DRIVE_FOLDER_ID!)
    return res.status(200).json(result)
  } catch (error) {
    return res.status(200).json({ ok: false, error: (error as Error).message })
  }
}
