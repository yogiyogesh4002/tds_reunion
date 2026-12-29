import type { VercelRequest, VercelResponse } from '@vercel/node'
import { requireAdmin } from './_lib/auth.js'
import { requireEnv } from './_lib/google.js'
import { DEFAULT_SETTINGS, readSettings, writeSettings, type EventSettings } from './_lib/settings.js'

/**
 * GET  — public. The upload page needs the title, description and deadline.
 * PUT  — organiser only. Saves the settings back into the Drive folder.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  let folderId: string
  try {
    folderId = requireEnv('DRIVE_FOLDER_ID')
  } catch {
    // Not configured yet: let the page render with its built-in wording.
    return res.status(200).json(DEFAULT_SETTINGS)
  }

  if (req.method === 'GET') {
    try {
      const settings = await readSettings(folderId)
      res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=300')
      return res.status(200).json(settings)
    } catch (error) {
      console.error('settings read failed', error)
      return res.status(200).json(DEFAULT_SETTINGS)
    }
  }

  if (req.method === 'PUT') {
    if (!requireAdmin(req, res)) return

    const body = (req.body ?? {}) as Partial<EventSettings>
    const current = await readSettings(folderId)

    const next: EventSettings = {
      ...current,
      ...body,
      // Re-validate anything a client could get wrong.
      title: String(body.title ?? current.title).slice(0, 120) || DEFAULT_SETTINGS.title,
      title_ta: String(body.title_ta ?? current.title_ta).slice(0, 120),
      description: String(body.description ?? current.description).slice(0, 300),
      description_ta: String(body.description_ta ?? current.description_ta).slice(0, 300),
      max_photos_per_upload: Math.min(
        200,
        Math.max(1, Number(body.max_photos_per_upload ?? current.max_photos_per_upload) || 30),
      ),
      is_active: Boolean(body.is_active ?? current.is_active),
      upload_deadline: body.upload_deadline ?? current.upload_deadline,
      cover_file_id: body.cover_file_id ?? current.cover_file_id,
    }

    try {
      await writeSettings(folderId, next)
      return res.status(200).json(next)
    } catch (error) {
      console.error('settings write failed', error)
      return res.status(500).json({ error: 'Could not save. Please try again.' })
    }
  }

  return res.status(405).json({ error: 'Method not allowed' })
}
