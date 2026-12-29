import type { EventSettings, PhotoRecord } from './types'

/**
 * Thin wrapper over the serverless API. Every call is same-origin and carries
 * the organiser's session cookie automatically, so no keys live in the browser.
 */
async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(path, {
    credentials: 'same-origin',
    ...init,
    headers: {
      ...(init.body && !(init.body instanceof FormData)
        ? { 'Content-Type': 'application/json' }
        : {}),
      ...(init.headers ?? {}),
    },
  })

  const text = await res.text()
  const data = text ? (JSON.parse(text) as unknown) : null

  if (!res.ok) {
    const message = (data as { error?: string } | null)?.error ?? `Request failed (${res.status})`
    throw new ApiError(message, res.status)
  }
  return data as T
}

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message)
  }
}

/* ---------------- Public ---------------- */

export function fetchEventSettings(): Promise<EventSettings> {
  return request<EventSettings>('/api/event')
}

/* ---------------- Session ---------------- */

export function fetchSession(): Promise<{ email: string | null }> {
  return request('/api/session')
}

export function signIn(email: string, password: string): Promise<{ email: string }> {
  return request('/api/session', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  })
}

export function signOut(): Promise<{ ok: true }> {
  return request('/api/session', { method: 'DELETE' })
}

/* ---------------- Organiser ---------------- */

export function fetchPhotos(): Promise<{ photos: PhotoRecord[] }> {
  return request('/api/admin/photos')
}

export function deletePhotos(ids: string[]): Promise<{ ok: true; deleted: number }> {
  return request('/api/admin/photos', {
    method: 'DELETE',
    body: JSON.stringify({ ids }),
  })
}

export function saveEventSettings(settings: EventSettings): Promise<EventSettings> {
  return request('/api/event', { method: 'PUT', body: JSON.stringify(settings) })
}

export function uploadCover(file: File): Promise<{ id: string }> {
  const form = new FormData()
  form.append('photo', file, file.name)
  return request('/api/admin/cover', { method: 'POST', body: form })
}

export function checkDriveConnection(): Promise<{ ok: boolean; name?: string; error?: string }> {
  return request('/api/admin/check')
}

/* ---------------- Image URLs ---------------- */

export function photoUrl(id: string, size: 'thumb' | 'full' = 'full'): string {
  return `/api/media?id=${encodeURIComponent(id)}&size=${size}`
}

/** Downloads the original bytes of one photo, for single saves and ZIPs. */
export async function downloadPhoto(id: string): Promise<Blob> {
  const res = await fetch(photoUrl(id, 'full'), { credentials: 'same-origin' })
  if (!res.ok) throw new ApiError('Could not download that photo.', res.status)
  return res.blob()
}
