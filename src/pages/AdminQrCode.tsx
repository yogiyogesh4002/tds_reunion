import { useCallback, useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Spinner } from '@/components/ui/Spinner'
import { DownloadIcon } from '@/components/Icons'
import { Logo } from '@/components/Logo'
import { fetchEventSettings } from '@/lib/api'
import type { EventSettings } from '@/lib/types'
import { downloadBlob } from '@/lib/utils'

export default function AdminQrCode() {
  const [settings, setSettings] = useState<EventSettings | null>(null)
  const [dataUrl, setDataUrl] = useState('')
  const [copied, setCopied] = useState(false)

  const uploadUrl = typeof window !== 'undefined' ? `${window.location.origin}/` : ''

  useEffect(() => {
    fetchEventSettings().then(setSettings).catch(() => setSettings(null))
  }, [])

  const render = useCallback(async () => {
    if (!uploadUrl) return
    setDataUrl(
      await QRCode.toDataURL(uploadUrl, {
        width: 1200,
        margin: 2,
        errorCorrectionLevel: 'H', // survives printing, photocopying and creases
        color: { dark: '#0E2A5CFF', light: '#FFFFFFFF' },
      }),
    )
  }, [uploadUrl])

  useEffect(() => {
    void render()
  }, [render])

  async function handleDownload() {
    if (!dataUrl) return
    const blob = await (await fetch(dataUrl)).blob()
    downloadBlob(blob, 'get-together-upload-qr.png')
  }

  async function handleCopyLink() {
    await navigator.clipboard.writeText(uploadUrl)
    setCopied(true)
    setTimeout(() => setCopied(false), 2500)
  }

  function handleWhatsApp() {
    const text = `${settings?.title ?? 'Our get-together'} — share your photos here: ${uploadUrl}`
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener')
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Card stripe>
        <h2 className="mb-2 font-display text-2xl font-extrabold">Upload link and QR code</h2>
        <p className="mb-6 text-lg text-navy-700">
          Print this, or send it on WhatsApp. Pointing a phone camera at it opens the upload page —
          nothing to install, nothing to sign in to.
        </p>

        <div className="mx-auto max-w-md rounded-3xl border-4 border-navy-900 bg-white p-6 text-center">
          {/* Printed and put on a table, so it should look official. */}
          <Logo size="md" plate={false} className="mx-auto mb-4 flex justify-center" />
          <p className="font-display text-2xl font-extrabold text-navy-900">
            {settings?.title ?? 'Our Get-Together Memories'}
          </p>
          <p className="mt-1 text-lg text-navy-700">Scan to share your photos</p>
          {dataUrl ? (
            <img
              src={dataUrl}
              alt={`QR code opening ${uploadUrl}`}
              className="mx-auto my-4 w-full max-w-xs"
            />
          ) : (
            <div className="flex h-64 items-center justify-center">
              <Spinner className="h-12 w-12" />
            </div>
          )}
          <p className="break-all text-base font-bold text-navy-700">{uploadUrl}</p>
          <p lang="ta" className="mt-2 font-tamil text-base text-navy-700">
            உங்கள் படங்களைப் பகிர இதை ஸ்கேன் செய்யுங்கள்
          </p>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <Button size="md" onClick={() => void handleDownload()} disabled={!dataUrl}>
            <DownloadIcon /> Download QR code
          </Button>
          <Button size="md" variant="secondary" onClick={() => window.print()}>
            Print
          </Button>
          <Button size="md" variant="secondary" onClick={handleWhatsApp}>
            Share on WhatsApp
          </Button>
          <Button size="md" variant="ghost" onClick={() => void handleCopyLink()}>
            {copied ? 'Link copied' : 'Copy link'}
          </Button>
        </div>

        {uploadUrl.includes('localhost') && (
          <p className="mt-5 rounded-2xl bg-gold-50 p-4 text-base text-navy-700">
            This code currently points at <strong>localhost</strong>, which only works on this
            computer. Open this page on your deployed site to get the code you can actually share.
          </p>
        )}
      </Card>
    </div>
  )
}
