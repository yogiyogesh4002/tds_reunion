import { getAccessToken } from './google.js'

/**
 * There is no database in this deployment, so the event's settings live as a
 * small JSON file inside the same Drive folder as the photos. One place to
 * back up, and the organiser can read it in Drive if they ever need to.
 */
const SETTINGS_FILENAME = '_event-settings.json'
const DRIVE_API = 'https://www.googleapis.com/drive/v3'
const DRIVE_UPLOAD = 'https://www.googleapis.com/upload/drive/v3'

export interface EventSettings {
  title: string
  title_ta: string
  description: string
  description_ta: string
  cover_file_id: string | null
  upload_deadline: string | null
  max_photos_per_upload: number
  is_active: boolean
}

export const DEFAULT_SETTINGS: EventSettings = {
  title: 'Our Get-Together Memories',
  title_ta: 'நம் சந்திப்பு நினைவுகள்',
  description: 'Share your beautiful memories with us!',
  description_ta: 'உங்கள் அழகான நினைவுகளை எங்களுடன் பகிருங்கள்!',
  cover_file_id: null,
  upload_deadline: null,
  max_photos_per_upload: 30,
  is_active: true,
}

/** Cached per warm instance; the public upload page reads this on every visit. */
let cache: { value: EventSettings; fileId: string | null; at: number } | null = null
const CACHE_MS = 30_000

async function findSettingsFile(folderId: string): Promise<string | null> {
  const token = await getAccessToken()
  const params = new URLSearchParams({
    q: `'${folderId}' in parents and name = '${SETTINGS_FILENAME}' and trashed = false`,
    fields: 'files(id)',
    supportsAllDrives: 'true',
    includeItemsFromAllDrives: 'true',
  })
  const res = await fetch(`${DRIVE_API}/files?${params}`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  if (!res.ok) return null
  const json = (await res.json()) as { files?: Array<{ id: string }> }
  return json.files?.[0]?.id ?? null
}

export async function readSettings(folderId: string): Promise<EventSettings> {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.value

  const fileId = await findSettingsFile(folderId)
  if (!fileId) {
    cache = { value: DEFAULT_SETTINGS, fileId: null, at: Date.now() }
    return DEFAULT_SETTINGS
  }

  const token = await getAccessToken()
  const res = await fetch(`${DRIVE_API}/files/${fileId}?alt=media&supportsAllDrives=true`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  if (!res.ok) {
    cache = { value: DEFAULT_SETTINGS, fileId, at: Date.now() }
    return DEFAULT_SETTINGS
  }

  try {
    const parsed = (await res.json()) as Partial<EventSettings>
    // Merge over defaults so a hand-edited file missing a key cannot break the page.
    const value = { ...DEFAULT_SETTINGS, ...parsed }
    cache = { value, fileId, at: Date.now() }
    return value
  } catch {
    return DEFAULT_SETTINGS
  }
}

export async function writeSettings(
  folderId: string,
  settings: EventSettings,
): Promise<EventSettings> {
  const token = await getAccessToken()
  const existingId = await findSettingsFile(folderId)
  const content = JSON.stringify(settings, null, 2)

  if (existingId) {
    const res = await fetch(
      `${DRIVE_UPLOAD}/files/${existingId}?uploadType=media&supportsAllDrives=true`,
      {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: content,
      },
    )
    if (!res.ok) throw new Error(`Could not save settings (${res.status})`)
  } else {
    const boundary = `b${Date.now().toString(16)}`
    const metadata = { name: SETTINGS_FILENAME, parents: [folderId] }
    const body =
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n` +
      `${JSON.stringify(metadata)}\r\n` +
      `--${boundary}\r\nContent-Type: application/json\r\n\r\n${content}\r\n--${boundary}--`

    const res = await fetch(`${DRIVE_UPLOAD}/files?uploadType=multipart&supportsAllDrives=true`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
    })
    if (!res.ok) throw new Error(`Could not save settings (${res.status})`)
  }

  cache = { value: settings, fileId: existingId, at: Date.now() }
  return settings
}

export function isClosed(settings: EventSettings): boolean {
  if (!settings.is_active) return true
  if (settings.upload_deadline && new Date(settings.upload_deadline).getTime() < Date.now()) {
    return true
  }
  return false
}
