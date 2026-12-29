import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { Spinner } from '@/components/ui/Spinner'
import * as api from '@/lib/api'
import type { EventSettings } from '@/lib/types'
import { toDateInputValue } from '@/lib/utils'

export default function AdminSettings() {
  const [settings, setSettings] = useState<EventSettings | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api
      .fetchEventSettings()
      .then(setSettings)
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false))
  }, [])

  function patch(changes: Partial<EventSettings>) {
    setSettings((cur) => (cur ? { ...cur, ...changes } : cur))
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    if (!settings) return
    setSaving(true)
    setMessage(null)
    setError(null)
    try {
      setSettings(await api.saveEventSettings(settings))
      setMessage('Saved. Guests will see the change within half a minute.')
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setSaving(false)
    }
  }

  async function handleCover(file: File) {
    setSaving(true)
    setError(null)
    try {
      const { id } = await api.uploadCover(file)
      patch({ cover_file_id: id })
      setMessage('Cover photo uploaded. Press Save settings to publish it.')
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Spinner className="h-12 w-12" />
      </div>
    )
  }

  if (!settings) {
    return (
      <Card className="border-coral bg-coral-50">
        <p role="alert" className="text-lg font-bold text-coral-600">
          {error ?? 'Could not load the settings.'}
        </p>
      </Card>
    )
  }

  return (
    <form onSubmit={handleSave} className="mx-auto max-w-3xl space-y-6">
      <Card stripe>
        <h2 className="mb-6 font-display text-2xl font-extrabold">What guests see</h2>
        <div className="space-y-6">
          <Input
            label="Event title (English)"
            value={settings.title}
            onChange={(e) => patch({ title: e.target.value })}
            required
          />
          <Input
            label="Event title (Tamil)"
            lang="ta"
            value={settings.title_ta}
            onChange={(e) => patch({ title_ta: e.target.value })}
          />
          <Input
            label="Short description (English)"
            value={settings.description}
            onChange={(e) => patch({ description: e.target.value })}
          />
          <Input
            label="Short description (Tamil)"
            lang="ta"
            value={settings.description_ta}
            onChange={(e) => patch({ description_ta: e.target.value })}
          />

          <div>
            <span className="mb-2 block font-display text-xl font-bold">Cover photo</span>
            {settings.cover_file_id && (
              <img
                src={api.photoUrl(settings.cover_file_id, 'thumb')}
                alt="Current cover"
                className="mb-3 h-40 w-full rounded-2xl border-4 border-navy-900 object-cover"
              />
            )}
            <input
              type="file"
              accept="image/*"
              disabled={saving}
              onChange={(e) => e.target.files?.[0] && void handleCover(e.target.files[0])}
              className="min-h-[56px] w-full rounded-xl border-4 border-navy-200 bg-white p-3 text-lg"
            />
          </div>
        </div>
      </Card>

      <Card>
        <h2 className="mb-6 font-display text-2xl font-extrabold">Collection rules</h2>
        <div className="space-y-6">
          <Input
            label="Upload deadline"
            type="date"
            hint="Leave empty for no deadline. After this date guests see a thank-you instead of the upload button."
            value={toDateInputValue(settings.upload_deadline)}
            onChange={(e) =>
              patch({
                upload_deadline: e.target.value
                  ? new Date(`${e.target.value}T23:59:59`).toISOString()
                  : null,
              })
            }
          />
          <Input
            label="Maximum photos per upload"
            type="number"
            min={1}
            max={200}
            value={settings.max_photos_per_upload}
            onChange={(e) =>
              patch({ max_photos_per_upload: Math.max(1, Number(e.target.value) || 1) })
            }
          />
          <label className="flex min-h-[60px] items-center gap-4 text-xl font-bold">
            <input
              type="checkbox"
              checked={settings.is_active}
              onChange={(e) => patch({ is_active: e.target.checked })}
              className="h-8 w-8 accent-gold-600"
            />
            Accepting photos right now
          </label>
        </div>
      </Card>

      {message && (
        <p role="status" className="text-lg font-bold text-teal-600">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="text-lg font-bold text-coral-600">
          {error}
        </p>
      )}

      <Button type="submit" disabled={saving} fullWidth>
        {saving ? 'Saving…' : 'Save settings'}
      </Button>
    </form>
  )
}
