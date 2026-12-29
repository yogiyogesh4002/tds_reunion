import type { VercelRequest, VercelResponse } from '@vercel/node'
import { requireAdmin } from '../_lib/auth.js'
import { listPhotos, requireEnv, trashFile } from '../_lib/google.js'

export interface PhotoDto {
  id: string
  contributor_name: string
  original_filename: string
  file_size: number
  mime_type: string
  uploaded_at: string
}

/**
 * GET    — every photo in the Drive folder, newest first.
 * DELETE — move the given ids to the Drive bin (recoverable for 30 days).
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireAdmin(req, res)) return

  const folderId = requireEnv('DRIVE_FOLDER_ID')

  if (req.method === 'GET') {
    try {
      const files = await listPhotos(folderId)
      const photos: PhotoDto[] = files.map((file) => ({
        id: file.id,
        contributor_name: file.appProperties?.contributor_name ?? '',
        original_filename: file.appProperties?.original_filename ?? file.name,
        file_size: Number(file.size ?? 0),
        mime_type: file.mimeType,
        uploaded_at: file.createdTime,
      }))
      return res.status(200).json({ photos })
    } catch (error) {
      console.error('list failed', error)
      return res.status(502).json({ error: 'Could not reach Google Drive.' })
    }
  }

  if (req.method === 'DELETE') {
    const { ids } = (req.body ?? {}) as { ids?: string[] }
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ error: 'Nothing was selected.' })
    }
    if (ids.length > 500) {
      return res.status(400).json({ error: 'Too many photos at once. Select fewer.' })
    }

    try {
      // Sequential on purpose: Drive rate-limits bursts of writes.
      for (const id of ids) await trashFile(id)
      return res.status(200).json({ ok: true, deleted: ids.length })
    } catch (error) {
      console.error('delete failed', error)
      return res.status(502).json({ error: 'Some photos could not be deleted.' })
    }
  }

  return res.status(405).json({ error: 'Method not allowed' })
}
