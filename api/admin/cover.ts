import type { VercelRequest, VercelResponse } from '@vercel/node'
import { requireAdmin } from '../_lib/auth.js'
import { requireEnv, uploadToDrive } from '../_lib/google.js'
import { extensionFor, parseMultipart, sniffImage } from '../_lib/validate.js'

export const config = { api: { bodyParser: false } }

/** Uploads the event cover photo into the same Drive folder. */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })
  if (!requireAdmin(req, res)) return

  try {
    const { file, tooLarge } = await parseMultipart(req)
    if (tooLarge) return res.status(413).json({ error: 'That image is too large.' })
    if (!file) return res.status(400).json({ error: 'No image was sent.' })

    const mimeType = sniffImage(file.buffer)
    if (!mimeType) return res.status(415).json({ error: 'That file is not an image.' })

    const uploaded = await uploadToDrive({
      folderId: requireEnv('DRIVE_FOLDER_ID'),
      filename: `_cover-${Date.now()}.${extensionFor(mimeType)}`,
      mimeType,
      bytes: file.buffer,
      appProperties: { app: 'gettogether-memories', kind: 'cover' },
    })

    return res.status(200).json({ ok: true, id: uploaded.id })
  } catch (error) {
    console.error('cover upload failed', error)
    return res.status(500).json({ error: 'Could not upload that image.' })
  }
}
