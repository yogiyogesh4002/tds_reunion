import type { VercelRequest, VercelResponse } from '@vercel/node'
import { readSession } from './_lib/auth.js'
import { getFileStream, getThumbnail, requireEnv } from './_lib/google.js'
import { readSettings } from './_lib/settings.js'

/**
 * Serves photo bytes from Drive.
 *
 * The Drive folder is never made public. Every image the browser displays
 * comes through here, and only a signed-in organiser may ask for one — with a
 * single exception: the event's cover photo, which the public upload page
 * needs to show.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const id = typeof req.query.id === 'string' ? req.query.id : ''
  const wantThumb = req.query.size === 'thumb'
  if (!id) return res.status(400).json({ error: 'Missing id' })

  let allowed = readSession(req) !== null

  if (!allowed) {
    // The cover photo is the one image a guest is allowed to fetch.
    try {
      const settings = await readSettings(requireEnv('DRIVE_FOLDER_ID'))
      allowed = settings.cover_file_id === id
    } catch {
      allowed = false
    }
  }

  if (!allowed) return res.status(401).json({ error: 'Please sign in again.' })

  try {
    const upstream = wantThumb ? await getThumbnail(id) : await getFileStream(id)

    if (!upstream || !upstream.ok) {
      return res.status(404).json({ error: 'Photo not found.' })
    }

    const buffer = Buffer.from(await upstream.arrayBuffer())
    res.setHeader('Content-Type', upstream.headers.get('content-type') ?? 'image/jpeg')
    res.setHeader('Content-Length', String(buffer.length))
    // Private: a shared cache must never hold someone's family photo.
    res.setHeader('Cache-Control', 'private, max-age=3600')
    return res.status(200).send(buffer)
  } catch (error) {
    console.error('media failed', error)
    return res.status(502).json({ error: 'Could not load that photo.' })
  }
}
