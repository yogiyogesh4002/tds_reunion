import { useCallback, useEffect, useState } from 'react'
import { fetchEventSettings } from '@/lib/api'
import type { EventSettings } from '@/lib/types'

/** Wording the guest sees before the server answers, so nothing flashes empty. */
export const FALLBACK_SETTINGS: EventSettings = {
  title: 'Our Get-Together Memories',
  title_ta: 'நம் சந்திப்பு நினைவுகள்',
  description: 'Share your beautiful memories with us!',
  description_ta: 'உங்கள் அழகான நினைவுகளை எங்களுடன் பகிருங்கள்!',
  cover_file_id: null,
  upload_deadline: null,
  max_photos_per_upload: 30,
  is_active: true,
}

export function useEvent() {
  const [settings, setSettings] = useState<EventSettings>(FALLBACK_SETTINGS)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setSettings(await fetchEventSettings())
      setError(null)
    } catch (err) {
      // A settings outage must never stop a guest sending photos.
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  return { settings, loading, error, reload: load }
}

export function isEventClosed(settings: EventSettings): boolean {
  if (!settings.is_active) return true
  if (settings.upload_deadline && new Date(settings.upload_deadline).getTime() < Date.now()) {
    return true
  }
  return false
}
