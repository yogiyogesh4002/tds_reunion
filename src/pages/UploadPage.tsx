import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { FullPageLoader } from '@/components/ui/Spinner'
import { LanguageToggle } from '@/components/LanguageToggle'
import { Logo } from '@/components/Logo'
import { PhotoPreviewGrid } from '@/components/PhotoPreviewGrid'
import { ProgressBar } from '@/components/ProgressBar'
import { CameraIcon, CheckIcon, MicIcon, UploadIcon, WarningIcon } from '@/components/Icons'
import { useI18n } from '@/lib/i18n'
import { isEventClosed, useEvent } from '@/hooks/useEvent'
import { isAcceptedImage, MAX_INPUT_BYTES, ACCEPTED_MIME } from '@/lib/compress'
import { uploadPhotos } from '@/lib/upload'
import { photoUrl } from '@/lib/api'
import { cn, fileKey, formatDate } from '@/lib/utils'
import type { SelectedPhoto } from '@/lib/types'

type Phase = 'picking' | 'uploading' | 'success' | 'partial'

export default function UploadPage() {
  const { t, lang } = useI18n()
  const { settings, loading } = useEvent()

  const [photos, setPhotos] = useState<SelectedPhoto[]>([])
  const [name, setName] = useState('')
  const [phase, setPhase] = useState<Phase>('picking')
  const [notices, setNotices] = useState<string[]>([])
  const [fatal, setFatal] = useState<string | null>(null)
  const [sentCount, setSentCount] = useState(0)
  const [announcement, setAnnouncement] = useState('')
  const [listening, setListening] = useState(false)

  const fileInputRef = useRef<HTMLInputElement>(null)
  /** Identifies this batch so a double-tap cannot store the same photo twice. */
  const clientTokenRef = useRef<string>(crypto.randomUUID())
  const objectUrls = useRef<string[]>([])

  const maxPhotos = settings.max_photos_per_upload
  const closed = isEventClosed(settings)

  useEffect(() => {
    const urls = objectUrls.current
    return () => urls.forEach((u) => URL.revokeObjectURL(u))
  }, [])

  const addFiles = useCallback(
    (fileList: FileList | null) => {
      if (!fileList || fileList.length === 0) return

      /*
        Copy out of the FileList right now, synchronously.

        The <input> is reset (value = '') as soon as this handler returns, so
        we must not read the list later. A FileList is live: once the input is
        cleared it reports zero files, and anything deferred into a setState
        updater — which React runs during the next render — would find it
        empty and silently add nothing.

        Everything below is therefore computed here, and state is set from the
        finished result. State updaters stay pure, which also matters under
        StrictMode, where React deliberately runs them twice.
      */
      const picked = Array.from(fileList)
      const problems: string[] = []
      const additions: SelectedPhoto[] = []
      const seen = new Set(photos.map((p) => fileKey(p.file)))
      let total = photos.length

      for (const file of picked) {
        if (!isAcceptedImage(file)) {
          problems.push(t('errNotImage', { name: file.name }))
          continue
        }
        if (file.size > MAX_INPUT_BYTES) {
          problems.push(t('errTooBig', { name: file.name }))
          continue
        }

        const key = fileKey(file)
        if (seen.has(key)) continue // same photo picked twice — silently ignore
        if (total >= maxPhotos) {
          problems.push(t('errTooMany', { n: maxPhotos }))
          break
        }

        seen.add(key)
        total++
        const previewUrl = URL.createObjectURL(file)
        objectUrls.current.push(previewUrl)
        additions.push({
          id: crypto.randomUUID(),
          file,
          previewUrl,
          status: 'ready',
          progress: 0,
        })
      }

      if (additions.length > 0) {
        setPhotos((current) => [...current, ...additions])
      }
      setNotices(Array.from(new Set(problems)))
      setAnnouncement(
        total === 1 ? t('selectedCountOne') : t('selectedCountMany', { n: total }),
      )
    },
    [photos, maxPhotos, t],
  )

  const removePhoto = useCallback(
    (id: string) => {
      // Announce from here, not from inside the updater: updaters must stay
      // pure, and StrictMode runs them twice.
      const remaining = photos.length - 1
      setPhotos((current) => current.filter((p) => p.id !== id))
      setAnnouncement(
        `${t('removedPhoto')} ${
          remaining === 1 ? t('selectedCountOne') : t('selectedCountMany', { n: remaining })
        }`,
      )
    },
    [photos, t],
  )

  const overallProgress = useMemo(() => {
    if (photos.length === 0) return 0
    const sum = photos.reduce(
      (acc, p) => acc + (p.status === 'done' ? 100 : p.status === 'uploading' ? p.progress : 0),
      0,
    )
    return sum / photos.length
  }, [photos])

  async function handleSend() {
    if (phase === 'uploading' || photos.length === 0) return // blocks double submits
    setPhase('uploading')
    setFatal(null)
    setNotices([])

    const outcome = await uploadPhotos(
      photos,
      { contributorName: name.trim(), clientToken: clientTokenRef.current },
      {
        onProgress: (id, progress) =>
          setPhotos((cur) => cur.map((p) => (p.id === id ? { ...p, progress } : p))),
        onStatus: (id, status, error) =>
          setPhotos((cur) => cur.map((p) => (p.id === id ? { ...p, status, error } : p))),
      },
    )

    if (outcome.fatalError) {
      setFatal(outcome.fatalError)
      setPhase('picking')
      return
    }

    setSentCount((prev) => prev + outcome.succeeded.length)

    if (outcome.failed.length === 0) {
      setPhase('success')
      setAnnouncement(t('successTitle'))
    } else {
      setPhase('partial')
      setAnnouncement(t('partialTitle'))
    }
  }

  function startOver() {
    objectUrls.current.forEach((u) => URL.revokeObjectURL(u))
    objectUrls.current = []
    clientTokenRef.current = crypto.randomUUID()
    setPhotos([])
    setSentCount(0)
    setPhase('picking')
    setNotices([])
    setFatal(null)
  }

  /** Optional browser voice input — never required, hidden where unsupported. */
  const speechSupported =
    typeof window !== 'undefined' &&
    ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window)

  function startVoiceInput() {
    const Ctor =
      (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike })
        .SpeechRecognition ??
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionLike })
        .webkitSpeechRecognition
    if (!Ctor) return

    const recognition = new Ctor()
    recognition.lang = lang === 'ta' ? 'ta-IN' : 'en-IN'
    recognition.interimResults = false
    recognition.maxAlternatives = 1
    recognition.onresult = (e) => {
      const said = e.results?.[0]?.[0]?.transcript
      if (said) setName(said.trim())
    }
    recognition.onend = () => setListening(false)
    recognition.onerror = () => setListening(false)
    setListening(true)
    recognition.start()
  }

  if (loading) return <FullPageLoader label={t('loading')} />

  const failedCount = photos.filter((p) => p.status === 'failed').length
  const doneCount = photos.filter((p) => p.status === 'done').length
  const busy = phase === 'uploading'

  const title = (lang === 'ta' && settings.title_ta) || settings.title
  const description = (lang === 'ta' && settings.description_ta) || settings.description

  return (
    <div
      className={cn(
        'mx-auto w-full max-w-3xl px-4 pt-6 sm:px-6',
        // Leave room for the fixed Send bar so it never covers the last card.
        photos.length > 0 && !closed && phase !== 'success' ? 'pb-44' : 'pb-24',
      )}
    >
      <a href="#main" className="skip-link">
        {t('skipToMain')}
      </a>

      {/* Live region: screen readers hear every count change and status change. */}
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>

      {/* Brand first, then the language choice, then the big title. */}
      <div className="mb-5 flex justify-center">
        <Logo size="lg" />
      </div>

      <div className="mb-6 flex justify-center">
        <LanguageToggle />
      </div>

      <header className="mb-8 text-center">
        {settings.cover_file_id && (
          <img
            src={photoUrl(settings.cover_file_id, 'full')}
            alt=""
            className="mx-auto mb-6 h-44 w-full max-w-xl rounded-3xl border-4 border-navy-900 object-cover shadow-card"
          />
        )}
        <h1 className="font-display text-4xl font-extrabold leading-tight text-navy-900 sm:text-5xl">
          {title || t('appTitle')}
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-xl text-navy-700">
          {description || t('appSubtitle')}
        </p>
      </header>

      <main id="main" className="space-y-8">
        {closed ? (
          <Card stripe>
            <div className="flex flex-col items-center gap-5 text-center">
              <span className="text-gold-700">
                <CameraIcon className="h-20 w-20" />
              </span>
              <h2 className="font-display text-3xl font-extrabold">{t('closedTitle')}</h2>
              <p className="text-xl text-navy-700">{t('closedBody')}</p>
            </div>
          </Card>
        ) : phase === 'success' ? (
          <SuccessPanel count={sentCount} onAgain={startOver} />
        ) : (
          <>
            {photos.length === 0 && (
              <Card stripe>
                <h2 className="mb-5 font-display text-2xl font-extrabold text-navy-900">
                  {t('howToTitle')}
                </h2>
                <ol className="space-y-5">
                  {[t('step1'), t('step2'), t('step3')].map((step, i) => (
                    <li key={i} className="flex items-start gap-4">
                      <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-4 border-navy-900 bg-gold font-display text-2xl font-extrabold text-navy-900">
                        {i + 1}
                      </span>
                      <span className="pt-2 text-xl leading-snug text-navy-900">{step}</span>
                    </li>
                  ))}
                </ol>
                <p className="mt-6 rounded-2xl bg-teal-50 p-4 text-lg text-teal-600">
                  {t('helpNote')}
                </p>
              </Card>
            )}

            <Card className="text-center">
              <input
                ref={fileInputRef}
                type="file"
                accept={ACCEPTED_MIME.join(',')}
                multiple
                className="sr-only"
                onChange={(e) => {
                  addFiles(e.target.files)
                  e.target.value = '' // lets the same photo be re-picked after removal
                }}
              />
              <span className="mx-auto mb-5 flex h-28 w-28 items-center justify-center rounded-full border-4 border-navy-900 bg-gold-50 text-navy-900">
                <UploadIcon className="h-16 w-16" />
              </span>
              <Button
                fullWidth
                disabled={busy}
                onClick={() => fileInputRef.current?.click()}
                className="uppercase tracking-wide"
              >
                {photos.length === 0 ? t('uploadButton') : t('addMoreButton')}
              </Button>
              {settings.upload_deadline && (
                <p className="mt-5 text-lg text-navy-700">
                  {t('deadlineNotice', { date: formatDate(settings.upload_deadline, lang) })}
                </p>
              )}
            </Card>

            {notices.length > 0 && (
              <Card className="border-coral bg-coral-50">
                <div className="flex items-start gap-4 text-coral-600">
                  <WarningIcon />
                  <ul className="space-y-2 text-lg font-bold">
                    {notices.map((n) => (
                      <li key={n}>{n}</li>
                    ))}
                  </ul>
                </div>
              </Card>
            )}

            {fatal && (
              <Card className="border-coral bg-coral-50">
                <p role="alert" className="text-lg font-bold text-coral-600">
                  {fatal}
                </p>
              </Card>
            )}

            {photos.length > 0 && (
              <>
                <Card>
                  <h2 className="mb-5 font-display text-2xl font-extrabold text-navy-900">
                    {photos.length === 1
                      ? t('selectedCountOne')
                      : t('selectedCountMany', { n: photos.length })}
                  </h2>
                  <PhotoPreviewGrid photos={photos} onRemove={removePhoto} disabled={busy} />
                </Card>

                <Card>
                  <Input
                    label={t('nameLabel')}
                    hint={t('nameOptional')}
                    placeholder={t('namePlaceholder')}
                    value={name}
                    maxLength={60}
                    autoComplete="name"
                    disabled={busy}
                    onChange={(e) => setName(e.target.value)}
                    trailing={
                      speechSupported ? (
                        <button
                          type="button"
                          onClick={startVoiceInput}
                          disabled={busy || listening}
                          aria-label={listening ? t('listening') : t('speakName')}
                          className="flex h-[68px] w-[68px] shrink-0 items-center justify-center rounded-2xl border-4 border-navy-900 bg-teal text-white disabled:opacity-60"
                        >
                          <MicIcon />
                        </button>
                      ) : null
                    }
                  />
                </Card>

                {busy && (
                  <Card>
                    <ProgressBar value={overallProgress} label={t('sending')} />
                    <p className="mt-4 text-lg text-navy-700">
                      {doneCount} / {photos.length}
                    </p>
                  </Card>
                )}

                {phase === 'partial' && failedCount > 0 && (
                  <Card className="border-coral bg-coral-50">
                    <h2 className="mb-3 font-display text-2xl font-extrabold text-coral-600">
                      {t('partialTitle')}
                    </h2>
                    <p className="text-lg text-navy-900">
                      {t('partialBody', { ok: doneCount, failed: failedCount })}
                    </p>
                  </Card>
                )}

                {/*
                  Fixed to the bottom of the screen, not sticky.
                  Sticky only pins while a tall container scrolls past, so on a
                  short page the button sat below the fold and the guest could
                  not see how to send. The primary action must never require
                  scrolling to find.
                */}
                <div className="fixed inset-x-0 bottom-0 z-30 border-t-4 border-navy-900 bg-cream/95 px-4 py-4 backdrop-blur-sm">
                  <div className="mx-auto w-full max-w-3xl">
                    <Button fullWidth size="lg" disabled={busy} onClick={handleSend}>
                      {busy
                        ? t('sending')
                        : phase === 'partial'
                          ? t('retryButton')
                          : t('sendButton')}
                    </Button>
                  </div>
                </div>
              </>
            )}
          </>
        )}
      </main>
    </div>
  )
}

function SuccessPanel({ count, onAgain }: { count: number; onAgain: () => void }) {
  const { t } = useI18n()
  return (
    <Card stripe>
      <div className="flex flex-col items-center gap-6 text-center">
        <span className="flex h-28 w-28 items-center justify-center rounded-full border-4 border-navy-900 bg-teal text-white">
          <CheckIcon className="h-16 w-16" />
        </span>
        <h2 className="font-display text-3xl font-extrabold leading-snug text-navy-900">
          {t('successTitle')}
        </h2>
        <p className="rounded-2xl bg-gold-50 px-6 py-4 font-display text-2xl font-extrabold text-navy-900">
          {t('successCount', { n: count })}
        </p>
        <Button variant="secondary" fullWidth onClick={onAgain}>
          {t('sendMore')}
        </Button>
      </div>
    </Card>
  )
}

/* Minimal structural type for the Web Speech API, which TS does not ship. */
interface SpeechRecognitionLike {
  lang: string
  interimResults: boolean
  maxAlternatives: number
  start: () => void
  onresult: ((event: { results: Array<Array<{ transcript: string }>> }) => void) | null
  onend: (() => void) | null
  onerror: (() => void) | null
}
