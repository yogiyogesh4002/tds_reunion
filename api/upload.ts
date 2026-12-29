import type { VercelRequest, VercelResponse } from '@vercel/node'
import { requireEnv, uploadToDrive } from './_lib/google.js'
import { isClosed, readSettings } from './_lib/settings.js'
import {
  cleanName,
  clientKey,
  extensionFor,
  parseMultipart,
  rateLimited,
  sniffImage,
} from './_lib/validate.js'

/** Busboy needs the raw stream, so Vercel's JSON body parser must stay off. */
export const config = { api: { bodyParser: false } }

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    const folderId = requireEnv('DRIVE_FOLDER_ID')

    if (rateLimited(clientKey(req))) {
      return res.status(429).json({ error: 'Too many photos sent just now. Please try again later.' })
    }

    const settings = await readSettings(folderId)
    if (isClosed(settings)) {
      return res.status(403).json({ error: 'Photo sharing has closed.' })
    }

    const { fields, file, tooLarge } = await parseMultipart(req)

    if (tooLarge) {
      return res.status(413).json({ error: 'That photo is too large to send.' })
    }
    if (!file) {
      return res.status(400).json({ error: 'No photo was sent.' })
    }

    // The declared type is a hint; the bytes are the truth.
    const mimeType = sniffImage(file.buffer)
    if (!mimeType) {
      return res.status(415).json({ error: 'That file is not a photo.' })
    }

    const contributor = cleanName(fields.contributor_name ?? '')
    const stamp = new Date().toISOString().replace(/[:.]/g, '-')
    const who = contributor || 'Unnamed'
    const filename = `${who}__${stamp}.${extensionFor(mimeType)}`

    const uploaded = await uploadToDrive({
      folderId,
      filename,
      mimeType,
      bytes: file.buffer,
      appProperties: {
        contributor_name: contributor,
        original_filename: file.filename.slice(-120),
        client_token: (fields.client_token ?? '').slice(0, 64),
        app: 'gettogether-memories',
      },
    })

    return res.status(200).json({ ok: true, id: uploaded.id })
  } catch (error) {
    console.error('upload failed', error)
    return res.status(500).json({ error: 'Something went wrong. Please try again.' })
  }
}
