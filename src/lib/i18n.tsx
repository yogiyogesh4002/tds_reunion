import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'

export type Lang = 'en' | 'ta'

/**
 * Every string the elderly visitor can see lives here.
 * Tamil is deliberately plain, spoken-style Tamil — not formal/literary Tamil.
 */
const dict = {
  // ---------- Upload page ----------
  appTitle: { en: 'Our Get-Together Memories', ta: 'நம் சந்திப்பு நினைவுகள்' },
  appSubtitle: {
    en: 'Share your beautiful memories with us!',
    ta: 'உங்கள் அழகான நினைவுகளை எங்களுடன் பகிருங்கள்!',
  },
  uploadButton: { en: 'UPLOAD YOUR PHOTOS', ta: 'உங்கள் படங்களைத் தேர்ந்தெடுங்கள்' },
  addMoreButton: { en: 'Add more photos', ta: 'இன்னும் படங்கள் சேர்க்க' },
  sendButton: { en: 'Send Photos', ta: 'படங்களை அனுப்பு' },
  sending: { en: 'Sending your photos…', ta: 'படங்கள் அனுப்பப்படுகிறது…' },

  howToTitle: { en: 'How to share your photos', ta: 'படங்களை எப்படி அனுப்புவது' },
  step1: { en: 'Tap the Upload Photos button.', ta: 'படங்களைத் தேர்ந்தெடுக்கும் பொத்தானை அழுத்துங்கள்.' },
  step2: { en: 'Select your photos from your phone.', ta: 'உங்கள் போனில் இருந்து படங்களைத் தேர்ந்தெடுங்கள்.' },
  step3: { en: 'Tap Send Photos.', ta: '"படங்களை அனுப்பு" பொத்தானை அழுத்துங்கள்.' },

  nameLabel: { en: 'Please enter your name', ta: 'உங்கள் பெயரை எழுதுங்கள்' },
  nameOptional: { en: 'This is optional. You can skip it.', ta: 'இது கட்டாயம் இல்லை. விட்டுவிடலாம்.' },
  namePlaceholder: { en: 'Your name', ta: 'உங்கள் பெயர்' },
  speakName: { en: 'Speak your name', ta: 'பெயரைச் சொல்லுங்கள்' },
  listening: { en: 'Listening…', ta: 'கேட்கிறது…' },

  selectedCountOne: { en: '1 photo selected', ta: '1 படம் தேர்ந்தெடுக்கப்பட்டது' },
  selectedCountMany: { en: '{n} photos selected', ta: '{n} படங்கள் தேர்ந்தெடுக்கப்பட்டன' },
  removePhoto: { en: 'Remove this photo', ta: 'இந்தப் படத்தை நீக்கு' },
  removedPhoto: { en: 'Photo removed.', ta: 'படம் நீக்கப்பட்டது.' },
  preparing: { en: 'Getting your photos ready…', ta: 'படங்கள் தயாராகின்றன…' },

  successTitle: {
    en: 'Thank you! Your beautiful memories have been received successfully.',
    ta: 'நன்றி! உங்கள் அழகான நினைவுகள் எங்களுக்குக் கிடைத்துவிட்டன.',
  },
  successCount: { en: '{n} photos received', ta: '{n} படங்கள் கிடைத்தன' },
  sendMore: { en: 'Send more photos', ta: 'இன்னும் படங்கள் அனுப்ப' },

  partialTitle: { en: 'Some photos did not go through', ta: 'சில படங்கள் அனுப்பப்படவில்லை' },
  partialBody: {
    en: '{ok} photos were sent. {failed} could not be sent. Please tap Try Again.',
    ta: '{ok} படங்கள் அனுப்பப்பட்டன. {failed} படங்கள் அனுப்ப முடியவில்லை. "மீண்டும் முயற்சி" அழுத்துங்கள்.',
  },
  retryButton: { en: 'Try Again', ta: 'மீண்டும் முயற்சி' },

  errTooMany: {
    en: 'You can send up to {n} photos at a time. Please remove a few.',
    ta: 'ஒரு முறையில் {n} படங்கள் வரை அனுப்பலாம். சிலவற்றை நீக்குங்கள்.',
  },
  errNotImage: { en: '{name} is not a photo, so it was skipped.', ta: '{name} ஒரு படம் இல்லை, அதனால் விடப்பட்டது.' },
  errTooBig: { en: '{name} is too large, so it was skipped.', ta: '{name} மிகப் பெரியது, அதனால் விடப்பட்டது.' },
  errNetwork: {
    en: 'The internet connection stopped. Please check it and tap Try Again.',
    ta: 'இணைய இணைப்பு நின்றுவிட்டது. சரிபார்த்து "மீண்டும் முயற்சி" அழுத்துங்கள்.',
  },
  errGeneric: { en: 'Something went wrong. Please tap Try Again.', ta: 'ஏதோ தவறு நடந்தது. "மீண்டும் முயற்சி" அழுத்துங்கள்.' },

  closedTitle: { en: 'Photo sharing has closed', ta: 'படங்கள் அனுப்புவது முடிந்துவிட்டது' },
  closedBody: {
    en: 'Thank you! We are no longer collecting photos for this event.',
    ta: 'நன்றி! இந்த நிகழ்ச்சிக்கு இனி படங்கள் சேகரிக்கப்படவில்லை.',
  },
  deadlineNotice: { en: 'Please send your photos before {date}.', ta: '{date} தேதிக்கு முன் படங்களை அனுப்புங்கள்.' },

  loading: { en: 'Please wait…', ta: 'சற்று காத்திருங்கள்…' },
  helpNote: {
    en: 'Nothing to remember. No password. Just pick your photos and send.',
    ta: 'கடவுச்சொல் தேவையில்லை. படங்களைத் தேர்ந்தெடுத்து அனுப்புங்கள், அவ்வளவுதான்.',
  },
  languageLabel: { en: 'Language', ta: 'மொழி' },
  skipToMain: { en: 'Skip to main content', ta: 'முக்கிய பகுதிக்குச் செல்' },
} as const

export type TranslationKey = keyof typeof dict

interface I18nValue {
  lang: Lang
  setLang: (l: Lang) => void
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string
}

const I18nContext = createContext<I18nValue | null>(null)
const STORAGE_KEY = 'gettogether-lang'

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => {
    const saved = localStorage.getItem(STORAGE_KEY)
    return saved === 'ta' || saved === 'en' ? saved : 'en' // English is the default
  })

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, lang)
    document.documentElement.lang = lang
  }, [lang])

  const setLang = useCallback((l: Lang) => setLangState(l), [])

  const t = useCallback<I18nValue['t']>(
    (key, vars) => {
      let text: string = dict[key][lang] ?? dict[key].en
      if (vars) {
        for (const [k, v] of Object.entries(vars)) {
          text = text.replaceAll(`{${k}}`, String(v))
        }
      }
      return text
    },
    [lang],
  )

  const value = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t])
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext)
  if (!ctx) throw new Error('useI18n must be used inside <I18nProvider>')
  return ctx
}
