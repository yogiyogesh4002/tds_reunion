import { useCallback, useEffect, useMemo, useState } from 'react'
import JSZip from 'jszip'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Spinner } from '@/components/ui/Spinner'
import { CloseIcon, DownloadIcon, TrashIcon } from '@/components/Icons'
import * as api from '@/lib/api'
import type { PhotoRecord, UploadStats } from '@/lib/types'
import { cn, downloadBlob, formatBytes, formatDateTime, sanitizeFilename } from '@/lib/utils'

function computeStats(photos: PhotoRecord[]): UploadStats {
  const contributors = new Set(
    photos.map((p) => p.contributor_name.trim().toLowerCase()).filter(Boolean),
  )
  return {
    total_photos: photos.length,
    total_bytes: photos.reduce((sum, p) => sum + (p.file_size || 0), 0),
    contributors: contributors.size,
    last_upload_at: photos[0]?.uploaded_at ?? null,
  }
}

export default function AdminGallery() {
  const [photos, setPhotos] = useState<PhotoRecord[]>([])
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [search, setSearch] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [lightbox, setLightbox] = useState<PhotoRecord | null>(null)
  const [drive, setDrive] = useState<{ ok: boolean; name?: string; error?: string } | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const { photos: rows } = await api.fetchPhotos()
      setPhotos(rows)
      setSelected(new Set())
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
    api.checkDriveConnection().then(setDrive).catch(() => setDrive(null))
  }, [load])

  /* Filtering happens in the browser: Drive returns the whole folder in one
     call, and a family event is hundreds of photos, not millions. */
  const visible = useMemo(() => {
    const term = search.trim().toLowerCase()
    const fromTime = from ? new Date(`${from}T00:00:00`).getTime() : null
    const toTime = to ? new Date(`${to}T23:59:59`).getTime() : null

    return photos.filter((p) => {
      if (term && !p.contributor_name.toLowerCase().includes(term)) return false
      const at = new Date(p.uploaded_at).getTime()
      if (fromTime !== null && at < fromTime) return false
      if (toTime !== null && at > toTime) return false
      return true
    })
  }, [photos, search, from, to])

  const stats = useMemo(() => computeStats(visible), [visible])
  const allSelected = visible.length > 0 && visible.every((p) => selected.has(p.id))

  function toggle(id: string) {
    setSelected((cur) => {
      const next = new Set(cur)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  async function handleDownloadOne(photo: PhotoRecord) {
    setBusy(`Downloading ${photo.original_filename}…`)
    try {
      downloadBlob(await api.downloadPhoto(photo.id), sanitizeFilename(photo.original_filename))
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(null)
    }
  }

  async function handleDownloadZip(targets: PhotoRecord[]) {
    if (targets.length === 0) return
    const zip = new JSZip()
    try {
      for (let i = 0; i < targets.length; i++) {
        const photo = targets[i]
        setBusy(`Preparing ZIP — ${i + 1} of ${targets.length}`)
        const blob = await api.downloadPhoto(photo.id)
        const who = sanitizeFilename(photo.contributor_name || 'unnamed')
        zip.file(`${who}/${i + 1}-${sanitizeFilename(photo.original_filename)}`, blob)
      }
      setBusy('Creating the ZIP file…')
      const out = await zip.generateAsync({ type: 'blob' })
      downloadBlob(out, `get-together-photos-${targets.length}.zip`)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(null)
    }
  }

  async function handleDelete(targets: PhotoRecord[]) {
    if (targets.length === 0) return
    const ok = window.confirm(
      `Move ${targets.length} photo${targets.length > 1 ? 's' : ''} to the Google Drive bin? ` +
        `You can restore them from Drive for 30 days.`,
    )
    if (!ok) return

    setBusy('Deleting…')
    try {
      await api.deletePhotos(targets.map((p) => p.id))
      await load()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(null)
    }
  }

  const selectedPhotos = visible.filter((p) => selected.has(p.id))

  return (
    <div className="space-y-6">
      {drive && !drive.ok && (
        <Card className="border-coral bg-coral-50">
          <p role="alert" className="text-lg font-bold text-coral-600">
            Google Drive is not connected: {drive.error}
          </p>
          <p className="mt-2 text-base text-navy-700">
            See section 4 of the README to finish the Google setup.
          </p>
        </Card>
      )}
      {drive?.ok && drive.name && (
        <p className="text-base text-navy-700">
          Connected to your Google Drive folder. Photos are saved straight into it.
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile label="Photos" value={String(stats.total_photos)} />
        <StatTile label="Contributors" value={String(stats.contributors)} />
        <StatTile label="Total size" value={formatBytes(stats.total_bytes)} />
        <StatTile
          label="Last upload"
          value={stats.last_upload_at ? formatDateTime(stats.last_upload_at) : '—'}
        />
      </div>

      <Card>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Search contributor">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Name…"
              className="min-h-[56px] w-full rounded-xl border-4 border-navy-200 bg-white px-4 text-lg"
            />
          </Field>
          <Field label="From date">
            <input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="min-h-[56px] w-full rounded-xl border-4 border-navy-200 bg-white px-4 text-lg"
            />
          </Field>
          <Field label="To date">
            <input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="min-h-[56px] w-full rounded-xl border-4 border-navy-200 bg-white px-4 text-lg"
            />
          </Field>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setSelected(allSelected ? new Set() : new Set(visible.map((p) => p.id)))}
            disabled={visible.length === 0}
          >
            {allSelected ? 'Clear selection' : `Select all (${visible.length})`}
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => void handleDownloadZip(selectedPhotos)}
            disabled={selected.size === 0 || busy !== null}
          >
            <DownloadIcon /> Download selected ({selected.size})
          </Button>
          <Button
            size="sm"
            onClick={() => void handleDownloadZip(visible)}
            disabled={visible.length === 0 || busy !== null}
          >
            <DownloadIcon /> Download all as ZIP
          </Button>
          <Button
            size="sm"
            variant="danger"
            onClick={() => void handleDelete(selectedPhotos)}
            disabled={selected.size === 0 || busy !== null}
          >
            <TrashIcon /> Delete selected
          </Button>
          <Button size="sm" variant="ghost" onClick={() => void load()} disabled={busy !== null}>
            Refresh
          </Button>
        </div>

        {busy && (
          <p aria-live="polite" className="mt-4 flex items-center gap-3 text-lg font-bold text-navy-700">
            <Spinner className="h-6 w-6" /> {busy}
          </p>
        )}
        {error && (
          <p role="alert" className="mt-4 text-lg font-bold text-coral-600">
            {error}
          </p>
        )}
      </Card>

      {loading ? (
        <div className="flex justify-center py-16">
          <Spinner className="h-12 w-12" />
        </div>
      ) : visible.length === 0 ? (
        <Card>
          <p className="py-10 text-center text-xl text-navy-700">
            {photos.length === 0
              ? 'No photos yet. Share the QR code and they will appear here.'
              : 'No photos match these filters.'}
          </p>
        </Card>
      ) : (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {visible.map((photo) => (
            <li key={photo.id}>
              <div
                className={cn(
                  'overflow-hidden rounded-2xl border-4 bg-white shadow-card',
                  selected.has(photo.id) ? 'border-gold' : 'border-navy-900',
                )}
              >
                <button
                  type="button"
                  onClick={() => setLightbox(photo)}
                  className="block aspect-square w-full bg-navy-50"
                  aria-label={`Preview ${photo.original_filename}`}
                >
                  <img
                    src={api.photoUrl(photo.id, 'thumb')}
                    alt={photo.original_filename}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                </button>
                <div className="space-y-2 p-3">
                  <p className="truncate font-display text-lg font-bold text-navy-900">
                    {photo.contributor_name || 'Not named'}
                  </p>
                  <p className="text-sm text-navy-700">{formatDateTime(photo.uploaded_at)}</p>
                  <div className="flex items-center gap-2">
                    <label className="flex min-h-[48px] flex-1 cursor-pointer items-center gap-2 text-base font-bold">
                      <input
                        type="checkbox"
                        checked={selected.has(photo.id)}
                        onChange={() => toggle(photo.id)}
                        className="h-7 w-7 accent-gold-600"
                      />
                      Select
                    </label>
                    <button
                      type="button"
                      onClick={() => void handleDownloadOne(photo)}
                      aria-label={`Download ${photo.original_filename}`}
                      className="flex h-[48px] w-[48px] items-center justify-center rounded-xl border-4 border-navy-900 bg-navy text-white"
                    >
                      <DownloadIcon />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete([photo])}
                      aria-label={`Delete ${photo.original_filename}`}
                      className="flex h-[48px] w-[48px] items-center justify-center rounded-xl border-4 border-coral-600 bg-coral text-white"
                    >
                      <TrashIcon />
                    </button>
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {lightbox && (
        <Lightbox
          photo={lightbox}
          onClose={() => setLightbox(null)}
          onDownload={() => void handleDownloadOne(lightbox)}
        />
      )}
    </div>
  )
}

function StatTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border-4 border-navy-900 bg-white p-5 shadow-card">
      <p className="text-base font-bold uppercase tracking-wide text-navy-700">{label}</p>
      <p className="mt-1 font-display text-3xl font-extrabold text-navy-900">{value}</p>
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-2 block font-display text-lg font-bold text-navy-900">{label}</span>
      {children}
    </label>
  )
}

function Lightbox({
  photo,
  onClose,
  onDownload,
}: {
  photo: PhotoRecord
  onClose: () => void
  onDownload: () => void
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Photo from ${photo.contributor_name || 'an unnamed guest'}`}
      className="fixed inset-0 z-50 flex flex-col bg-navy-900/95 p-4"
    >
      <div className="flex items-center justify-between gap-4 text-white">
        <div>
          <p className="font-display text-xl font-bold">{photo.contributor_name || 'Not named'}</p>
          <p className="text-base text-navy-100">
            {formatDateTime(photo.uploaded_at)} · {formatBytes(photo.file_size)}
          </p>
        </div>
        <div className="flex gap-3">
          <Button size="sm" variant="primary" onClick={onDownload}>
            <DownloadIcon /> Download
          </Button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            autoFocus
            className="flex h-[52px] w-[52px] items-center justify-center rounded-xl border-4 border-white text-white"
          >
            <CloseIcon />
          </button>
        </div>
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center pt-4">
        <img
          src={api.photoUrl(photo.id, 'full')}
          alt={photo.original_filename}
          className="max-h-full max-w-full object-contain"
        />
      </div>
    </div>
  )
}
