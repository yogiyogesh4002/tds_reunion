/**
 * Minimal Google Drive client.
 *
 * Uses plain fetch against the Drive REST API rather than the `googleapis`
 * package, which is tens of megabytes and would slow every cold start.
 *
 * Authentication is a long-lived refresh token belonging to the organiser's
 * own Google account. A service account cannot be used here: a file it
 * uploads is owned by the service account, which has no storage quota of its
 * own, so Drive rejects the upload to a personal @gmail.com folder.
 */

const TOKEN_URL = 'https://oauth2.googleapis.com/token'
const DRIVE_API = 'https://www.googleapis.com/drive/v3'
const DRIVE_UPLOAD = 'https://www.googleapis.com/upload/drive/v3'

export interface DriveFile {
  id: string
  name: string
  mimeType: string
  size?: string
  createdTime: string
  appProperties?: Record<string, string>
}

/** Access tokens last an hour; cache per warm lambda instance. */
let cachedToken: { value: string; expiresAt: number } | null = null

export function requireEnv(name: string): string {
  const value = process.env[name]
  if (!value) throw new Error(`Missing environment variable: ${name}`)
  return value
}

export async function getAccessToken(): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) {
    return cachedToken.value
  }

  const body = new URLSearchParams({
    client_id: requireEnv('GOOGLE_CLIENT_ID'),
    client_secret: requireEnv('GOOGLE_CLIENT_SECRET'),
    refresh_token: requireEnv('GOOGLE_REFRESH_TOKEN'),
    grant_type: 'refresh_token',
  })

  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  })

  if (!res.ok) {
    throw new Error(`Google token refresh failed (${res.status})`)
  }

  const json = (await res.json()) as { access_token: string; expires_in: number }
  cachedToken = {
    value: json.access_token,
    expiresAt: Date.now() + json.expires_in * 1000,
  }
  return cachedToken.value
}

async function driveFetch(path: string, init: RequestInit = {}, base = DRIVE_API) {
  const token = await getAccessToken()
  return fetch(`${base}${path}`, {
    ...init,
    headers: {
      ...(init.headers ?? {}),
      Authorization: `Bearer ${token}`,
    },
  })
}

/**
 * Upload one photo into the event folder.
 * Metadata travels in appProperties so the contributor's name survives even if
 * the organiser renames the file in Drive.
 */
export async function uploadToDrive(opts: {
  folderId: string
  filename: string
  mimeType: string
  bytes: Buffer
  appProperties: Record<string, string>
}): Promise<DriveFile> {
  const metadata = {
    name: opts.filename,
    parents: [opts.folderId],
    appProperties: opts.appProperties,
  }

  const boundary = `boundary${Date.now().toString(16)}`
  const body = Buffer.concat([
    Buffer.from(
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n` +
        `${JSON.stringify(metadata)}\r\n--${boundary}\r\nContent-Type: ${opts.mimeType}\r\n\r\n`,
    ),
    opts.bytes,
    Buffer.from(`\r\n--${boundary}--`),
  ])

  const res = await driveFetch(
    '/files?uploadType=multipart&fields=id,name,mimeType,size,createdTime,appProperties&supportsAllDrives=true',
    {
      method: 'POST',
      headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
      body: body as unknown as BodyInit,
    },
    DRIVE_UPLOAD,
  )

  if (!res.ok) {
    throw new Error(`Drive upload failed (${res.status}): ${await res.text()}`)
  }
  return (await res.json()) as DriveFile
}

/** Every photo in the folder, newest first. Pages through the whole folder. */
export async function listPhotos(folderId: string): Promise<DriveFile[]> {
  const files: DriveFile[] = []
  let pageToken: string | undefined

  do {
    const params = new URLSearchParams({
      q: `'${folderId}' in parents and trashed = false and mimeType contains 'image/'`,
      fields: 'nextPageToken, files(id,name,mimeType,size,createdTime,appProperties)',
      orderBy: 'createdTime desc',
      pageSize: '200',
      supportsAllDrives: 'true',
      includeItemsFromAllDrives: 'true',
    })
    if (pageToken) params.set('pageToken', pageToken)

    const res = await driveFetch(`/files?${params}`)
    if (!res.ok) throw new Error(`Drive list failed (${res.status})`)

    const json = (await res.json()) as { files?: DriveFile[]; nextPageToken?: string }
    files.push(...(json.files ?? []))
    pageToken = json.nextPageToken
  } while (pageToken)

  return files
}

/** Raw bytes of one file, streamed back to the caller. */
export async function getFileStream(fileId: string): Promise<Response> {
  return driveFetch(`/files/${encodeURIComponent(fileId)}?alt=media&supportsAllDrives=true`)
}

/** Drive's own generated thumbnail, which keeps the admin grid light. */
export async function getThumbnail(fileId: string, size = 400): Promise<Response | null> {
  const res = await driveFetch(
    `/files/${encodeURIComponent(fileId)}?fields=thumbnailLink&supportsAllDrives=true`,
  )
  if (!res.ok) return null
  const { thumbnailLink } = (await res.json()) as { thumbnailLink?: string }
  if (!thumbnailLink) return null

  const token = await getAccessToken()
  return fetch(thumbnailLink.replace(/=s\d+$/, `=s${size}`), {
    headers: { Authorization: `Bearer ${token}` },
  })
}

export async function getFileMeta(fileId: string): Promise<DriveFile | null> {
  const res = await driveFetch(
    `/files/${encodeURIComponent(fileId)}?fields=id,name,mimeType,size,createdTime,appProperties&supportsAllDrives=true`,
  )
  if (!res.ok) return null
  return (await res.json()) as DriveFile
}

/** Moves a file to the Drive bin — recoverable for 30 days, unlike a purge. */
export async function trashFile(fileId: string): Promise<void> {
  const res = await driveFetch(
    `/files/${encodeURIComponent(fileId)}?supportsAllDrives=true`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ trashed: true }),
    },
  )
  if (!res.ok) throw new Error(`Drive delete failed (${res.status})`)
}

/**
 * Confirms Google is reachable and the folder accepts our queries.
 *
 * It deliberately does NOT read the folder's own metadata. Under the narrow
 * `drive.file` scope the app may only see files it created, so asking for a
 * folder the organiser made by hand always returns 404 — even though writing
 * into that folder works perfectly. Listing is the honest test.
 */
export async function checkFolder(folderId: string): Promise<{ ok: boolean; name?: string; error?: string }> {
  try {
    await getAccessToken()
  } catch {
    return { ok: false, error: 'Google rejected the saved credentials. Run npm run google-token again.' }
  }

  const params = new URLSearchParams({
    q: `'${folderId}' in parents and trashed = false`,
    fields: 'files(id)',
    pageSize: '1',
    supportsAllDrives: 'true',
    includeItemsFromAllDrives: 'true',
  })

  const res = await driveFetch(`/files?${params}`)
  if (!res.ok) {
    return { ok: false, error: `Drive returned ${res.status} for that folder id.` }
  }
  return { ok: true, name: folderId }
}
