import { useI18n } from '@/lib/i18n'
import type { SelectedPhoto } from '@/lib/types'
import { CloseIcon, CheckIcon, WarningIcon } from './Icons'
import { cn } from '@/lib/utils'

interface Props {
  photos: SelectedPhoto[]
  onRemove: (id: string) => void
  /** Removal is hidden while a batch is in flight. */
  disabled?: boolean
}

export function PhotoPreviewGrid({ photos, onRemove, disabled }: Props) {
  const { t } = useI18n()

  return (
    <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3" aria-label={t('selectedCountMany', { n: photos.length })}>
      {photos.map((photo) => (
        <li key={photo.id} className="relative">
          <div
            className={cn(
              'relative aspect-square overflow-hidden rounded-2xl border-4 bg-navy-50',
              photo.status === 'failed' ? 'border-coral' : 'border-navy-900',
            )}
          >
            <img
              src={photo.previewUrl}
              alt={photo.file.name}
              loading="lazy"
              className="h-full w-full object-cover"
            />

            {photo.status === 'uploading' && (
              <div className="absolute inset-x-0 bottom-0 bg-navy-900/85 px-2 py-2">
                <div className="h-3 w-full overflow-hidden rounded-full bg-white/30">
                  <div className="h-full bg-gold transition-[width]" style={{ width: `${photo.progress}%` }} />
                </div>
              </div>
            )}

            {photo.status === 'done' && (
              <div className="absolute inset-0 flex items-center justify-center bg-teal/80 text-white">
                <CheckIcon className="h-14 w-14" />
              </div>
            )}

            {photo.status === 'failed' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-coral/85 p-2 text-center text-white">
                <WarningIcon className="h-10 w-10" />
                <span className="text-sm font-bold leading-tight">{t('retryButton')}</span>
              </div>
            )}
          </div>

          {!disabled && photo.status !== 'done' && (
            <button
              type="button"
              onClick={() => onRemove(photo.id)}
              aria-label={`${t('removePhoto')}: ${photo.file.name}`}
              className="absolute -right-2 -top-2 flex h-[52px] w-[52px] items-center justify-center rounded-full border-4 border-navy-900 bg-coral text-white shadow-card hover:bg-coral-600"
            >
              <CloseIcon />
            </button>
          )}
        </li>
      ))}
    </ul>
  )
}
