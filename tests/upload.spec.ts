import { test, expect, type Page } from '@playwright/test'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'

/**
 * End-to-end cover for the guest upload journey.
 *
 * These exist because two bugs shipped that unit tests would not have caught:
 *
 *  1. The change handler passed the live FileList to addFiles and cleared the
 *     input on the next line, so every picked photo was silently discarded.
 *  2. The Send button used `sticky bottom-4`, which left it below the fold on
 *     a phone — the guest could select photos and never find how to send them.
 *
 * Both only show up in a real browser, at a real phone size, driving the real
 * file input. So that is what these do.
 */

const ADMIN_EMAIL = 'admin@gmail.com'
const ADMIN_PASSWORD = 'Admin@123'

/** A valid PNG written to disk, so setInputFiles has a real file to pick. */
function makePng(name: string, width = 8, height = 8): string {
  const crcTable: number[] = []
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    crcTable[n] = c >>> 0
  }
  const chunk = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type), data])
    const len = Buffer.alloc(4)
    len.writeUInt32BE(data.length)
    let crc = 0xffffffff
    for (const byte of body) crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8)
    const crcBuf = Buffer.alloc(4)
    crcBuf.writeUInt32BE((crc ^ 0xffffffff) >>> 0)
    return Buffer.concat([len, body, crcBuf])
  }

  const raw = Buffer.concat(
    Array.from({ length: height }, () =>
      Buffer.concat([Buffer.from([0]), Buffer.alloc(width * 3, 180)]),
    ),
  )
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8
  ihdr[9] = 2

  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ])

  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'gtm-')), name)
  fs.writeFileSync(file, png)
  return file
}

/** Picks files through the real <input type="file">, as a guest would. */
async function pickPhotos(page: Page, files: string[]) {
  await page.setInputFiles('input[type="file"]', files)
}

/** Removes anything these tests put in the organiser's Drive folder. */
async function cleanupUploads(page: Page, contributor: string) {
  const ctx = page.context()
  const login = await ctx.request.post('/api/session', {
    data: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
  })
  if (!login.ok()) return

  const res = await ctx.request.get('/api/admin/photos')
  if (!res.ok()) return

  const { photos } = (await res.json()) as {
    photos: Array<{ id: string; contributor_name: string }>
  }
  const ids = photos.filter((p) => p.contributor_name === contributor).map((p) => p.id)
  if (ids.length > 0) {
    await ctx.request.fetch('/api/admin/photos', { method: 'DELETE', data: { ids } })
  }
}

test.describe('guest upload journey', () => {
  test('picked photos appear as thumbnails and are counted', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('button', { name: /upload your photos/i })).toBeVisible()

    await pickPhotos(page, [makePng('one.png'), makePng('two.png')])

    // The regression: these were silently dropped and nothing changed.
    await expect(page.getByRole('heading', { name: '2 photos selected' })).toBeVisible()
    await expect(page.locator('img[alt="one.png"]')).toBeVisible()
    await expect(page.locator('img[alt="two.png"]')).toBeVisible()
  })

  test('Send Photos is on screen without scrolling', async ({ page }) => {
    await page.goto('/')
    await pickPhotos(page, [makePng('one.png')])

    const send = page.getByRole('button', { name: 'Send Photos', exact: true })
    await expect(send).toBeVisible()

    // The real assertion: inside the viewport, not merely present in the DOM.
    const box = await send.boundingBox()
    const viewport = page.viewportSize()
    expect(box, 'Send button has no layout box').not.toBeNull()
    expect(
      box!.y + box!.height,
      'Send button sits below the fold — a guest cannot find it',
    ).toBeLessThanOrEqual(viewport!.height)
  })

  test('removing a photo updates the count and keeps the rest', async ({ page }) => {
    await page.goto('/')
    await pickPhotos(page, [makePng('keep.png'), makePng('drop.png')])
    await expect(page.getByRole('heading', { name: '2 photos selected' })).toBeVisible()

    await page.getByRole('button', { name: /Remove this photo: drop\.png/i }).click()

    await expect(page.getByRole('heading', { name: '1 photo selected' })).toBeVisible()
    await expect(page.locator('img[alt="keep.png"]')).toBeVisible()
    await expect(page.locator('img[alt="drop.png"]')).toHaveCount(0)
  })

  test('a non-image file is refused with plain wording', async ({ page }) => {
    const notAPhoto = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'gtm-')), 'notes.txt')
    fs.writeFileSync(notAPhoto, 'this is not a photo')

    await page.goto('/')
    await pickPhotos(page, [notAPhoto])

    await expect(page.getByText(/is not a photo, so it was skipped/i)).toBeVisible()
    await expect(page.getByRole('heading', { name: /photos? selected/i })).toHaveCount(0)
  })

  test('sending reaches Google Drive and thanks the guest', async ({ page }) => {
    const contributor = `E2E ${Date.now()}`

    try {
      await page.goto('/')
      await pickPhotos(page, [makePng('memory.png')])

      await page.getByRole('textbox', { name: /enter your name/i }).fill(contributor)
      await page.getByRole('button', { name: 'Send Photos', exact: true }).click()

      // Target the heading: the same words also sit in the screen-reader
      // live region, so a bare text match is ambiguous.
      await expect(
        page.getByRole('heading', { name: /your beautiful memories have been received/i }),
      ).toBeVisible({ timeout: 60_000 })
      await expect(page.getByText('1 photos received')).toBeVisible()

      // It must actually be in Drive, not just claimed on screen.
      const ctx = page.context()
      await ctx.request.post('/api/session', {
        data: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
      })
      const res = await ctx.request.get('/api/admin/photos')
      const { photos } = (await res.json()) as {
        photos: Array<{ contributor_name: string }>
      }
      expect(photos.some((p) => p.contributor_name === contributor)).toBe(true)
    } finally {
      await cleanupUploads(page, contributor)
    }
  })

  test('Tamil is available and translates the main action', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'தமிழ்' }).click()
    await expect(page.getByRole('button', { name: /படங்களைத் தேர்ந்தெடுங்கள்/ })).toBeVisible()
  })
})

test.describe('organiser area', () => {
  test('the gallery is closed to anyone not signed in', async ({ page }) => {
    await page.goto('/admin/photos')
    await expect(page.getByRole('heading', { name: /organiser sign in/i })).toBeVisible()
  })

  test('signing in opens the dashboard', async ({ page }) => {
    await page.goto('/admin')
    await page.getByRole('textbox', { name: 'Email' }).fill(ADMIN_EMAIL)
    await page.getByRole('textbox', { name: 'Password' }).fill(ADMIN_PASSWORD)
    await page.getByRole('button', { name: /sign in/i }).click()

    await expect(page.getByText(/organiser dashboard/i)).toBeVisible()
    await expect(page.getByText(/connected to your google drive folder/i)).toBeVisible({
      timeout: 30_000,
    })
  })

  test('a wrong password is refused', async ({ page }) => {
    await page.goto('/admin')
    await page.getByRole('textbox', { name: 'Email' }).fill(ADMIN_EMAIL)
    await page.getByRole('textbox', { name: 'Password' }).fill('not-the-password')
    await page.getByRole('button', { name: /sign in/i }).click()

    await expect(page.getByText(/did not work/i)).toBeVisible()
    await expect(page.getByText(/organiser dashboard/i)).toHaveCount(0)
  })
})

test.describe('branding', () => {
  test('the TDS Global logo loads on the guest page', async ({ page }) => {
    await page.goto('/')
    const logo = page.getByRole('img', { name: /TDS Global/i }).first()
    await expect(logo).toBeVisible()

    // A broken <img> is still "visible" to the DOM, so check it decoded.
    const width = await logo.evaluate((el) => (el as HTMLImageElement).naturalWidth)
    expect(width, 'logo file failed to load').toBeGreaterThan(0)
  })

  test('the logo appears on the printable QR card', async ({ page }) => {
    await page.goto('/admin')
    await page.getByRole('textbox', { name: 'Email' }).fill(ADMIN_EMAIL)
    await page.getByRole('textbox', { name: 'Password' }).fill(ADMIN_PASSWORD)
    // Wait for the session to be established before navigating. Going
    // straight to /admin/qr races the sign-in and bounces to the login page,
    // which passes locally and fails against a slower deployment.
    await page.getByRole('button', { name: /sign in/i }).click()
    await expect(page.getByText(/organiser dashboard/i)).toBeVisible()
    await page.getByRole('link', { name: 'QR code' }).click()

    await expect(page.getByRole('img', { name: /TDS Global/i }).first()).toBeVisible()
    await expect(page.getByRole('img', { name: /QR code opening/i })).toBeVisible()
  })
})
