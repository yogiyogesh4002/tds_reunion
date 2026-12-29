import busboy from 'busboy'
import type { VercelRequest } from '@vercel/node'

/** Vercel caps a serverless request body at ~4.5 MB; stay safely under it. */
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024

export interface ParsedUpload {
  fields: Record<string, string>
  file: { buffer: Buffer; filename: string; mimeType: string } | null
  tooLarge: boolean
}

/** Reads one multipart/form-data request into memory, with a hard size cap. */
export function parseMultipart(req: VercelRequest): Promise<ParsedUpload> {
  return new Promise((resolve, reject) => {
    const contentType = req.headers['content-type']
    if (!contentType?.includes('multipart/form-data')) {
      return reject(new Error('Expected multipart/form-data'))
    }

    const bb = busboy({
      headers: req.headers as Record<string, string>,
      limits: { files: 1, fileSize: MAX_UPLOAD_BYTES, fields: 10, fieldSize: 1024 },
    })

    const fields: Record<string, string> = {}
    let file: ParsedUpload['file'] = null
    let tooLarge = false

    bb.on('field', (name, value) => {
      fields[name] = value
    })

    bb.on('file', (_name, stream, info) => {
      const chunks: Buffer[] = []
      stream.on('data', (chunk: Buffer) => chunks.push(chunk))
      stream.on('limit', () => {
        tooLarge = true
        stream.resume()
      })
      stream.on('end', () => {
        if (!tooLarge) {
          file = {
            buffer: Buffer.concat(chunks),
            filename: info.filename ?? 'photo.jpg',
            mimeType: info.mimeType ?? 'application/octet-stream',
          }
        }
      })
    })

    bb.on('close', () => resolve({ fields, file, tooLarge }))
    bb.on('error', reject)

    req.pipe(bb)
  })
}

/**
 * Confirms the bytes really are an image, whatever the browser declared.
 * Returns the true MIME type, or null to reject the upload.
 */
export function sniffImage(bytes: Buffer): string | null {
  if (bytes.length < 12) return null

  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg'
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return 'image/png'
  }

  const brand = bytes.subarray(4, 12).toString('latin1')
  if (brand.startsWith('ftyp')) {
    const sub = brand.slice(4)
    if (/^(heic|heix|hevc|mif1|msf1)/.test(sub)) return 'image/heic'
  }

  if (
    bytes.subarray(0, 4).toString('latin1') === 'RIFF' &&
    bytes.subarray(8, 12).toString('latin1') === 'WEBP'
  ) {
    return 'image/webp'
  }

  return null
}

export function extensionFor(mime: string): string {
  switch (mime) {
    case 'image/png':
      return 'png'
    case 'image/webp':
      return 'webp'
    case 'image/heic':
      return 'heic'
    default:
      return 'jpg'
  }
}

/** Strips anything script-like out of the free-text contributor name. */
export function cleanName(raw: string): string {
  return raw
    .replace(/[<>\\/:"|?*\u0000-\u001F]/g, '')
    .trim()
    .slice(0, 60)
}

/**
 * Best-effort flood protection, held in the warm lambda's memory.
 *
 * Vercel may run several instances, so this is a speed bump rather than a
 * guarantee. It is enough to stop one person's script filling the Drive, and
 * it costs no extra infrastructure. See the README for the stronger option.
 */
const hits = new Map<string, number[]>()
const WINDOW_MS = 60 * 60 * 1000
const MAX_PER_WINDOW = 300

export function rateLimited(key: string): boolean {
  const now = Date.now()
  const recent = (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS)
  if (recent.length >= MAX_PER_WINDOW) {
    hits.set(key, recent)
    return true
  }
  recent.push(now)
  hits.set(key, recent)

  if (hits.size > 5000) hits.clear() // keep memory bounded
  return false
}

export function clientKey(req: VercelRequest): string {
  const forwarded = req.headers['x-forwarded-for']
  const ip = Array.isArray(forwarded) ? forwarded[0] : forwarded?.split(',')[0]?.trim()
  return ip || 'unknown'
}
