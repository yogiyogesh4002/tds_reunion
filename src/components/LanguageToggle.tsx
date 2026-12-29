import { useI18n } from '@/lib/i18n'
import { cn } from '@/lib/utils'

/**
 * Two big side-by-side choices rather than a dropdown — a dropdown is one more
 * concept than we want to ask a first-time smartphone user to learn.
 */
export function LanguageToggle() {
  const { lang, setLang, t } = useI18n()

  const option = (value: 'en' | 'ta', text: string) => (
    <button
      type="button"
      onClick={() => setLang(value)}
      aria-pressed={lang === value}
      className={cn(
        'min-h-[52px] min-w-[112px] rounded-xl px-5 py-2 font-display text-lg font-bold transition-colors',
        lang === value
          ? 'bg-navy-900 text-gold'
          : 'bg-white text-navy-900 hover:bg-gold-50',
      )}
    >
      {text}
    </button>
  )

  return (
    <div
      role="group"
      aria-label={t('languageLabel')}
      className="inline-flex gap-2 rounded-2xl border-4 border-navy-900 bg-white p-1.5 shadow-card"
    >
      {option('en', 'English')}
      {option('ta', 'தமிழ்')}
    </div>
  )
}
