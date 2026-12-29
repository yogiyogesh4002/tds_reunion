import { compressPhoto } from './compress'
import type { SelectedPhoto } from './types'

/** How many photos travel at once. Two keeps weak mobile links stable. */
const CONCURRENCY = 2
const MAX_ATTEMPTS = 3

export interface UploadCallbacks {
  onProgress: (id: string, progress: number) => void
  onStatus: (id: string, status: SelectedPhoto['status'], error?: string) => void
}

export interface UploadOutcome {
  succeeded: string[]
  failed: string[]
  /** Set when the whole batch was rejected (deadline passed, rate limited…). */
  fatalError?: string
}

class FatalUploadError extends Error {}

function postOne(
  file: File,
  opts: { contributorName: string; clientToken: string; photoId: string },
  cb: UploadCallbacks,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const form = new FormData()
    form.append('contributor_name', opts.contributorName)
    form.append('client_token', opts.clientToken)
    form.append('photo', file, file.name)

    const xhr = new XMLHttpRequest()
    xhr.open('POST', '/api/upload', true)
    xhr.timeout = 120_000

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) {
        cb.onProgress(opts.photoId, Math.round((e.loaded / e.total) * 100))
      }
    }

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) return resolve()

      let message = `Upload failed (${xhr.status})`
      try {
        const body = JSON.parse(xhr.responseText) as { error?: string }
        if (body.error) message = body.error
      } catch {
        /* keep the status-code message */
      }
      // 4xx other than a timeout will not succeed on a retry.
      if (xhr.status === 429 || (xhr.status >= 400 && xhr.status < 500 && xhr.status !== 408)) {
        return reject(new FatalUploadError(message))
      }
      reject(new Error(message))
    }

    xhr.onerror = () => reject(new Error('network'))
    xhr.ontimeout = () => reject(new Error('network'))
    xhr.send(form)
  })
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/**
 * Send every photo that is not already uploaded.
 *
 * Photos are never dropped from the selection: a failure only marks that one
 * item `failed`, so the guest can tap "Try Again" and resend just those.
 */
export async function uploadPhotos(
  photos: SelectedPhoto[],
  opts: { contributorName: string; clientToken: string },
  cb: UploadCallbacks,
): Promise<UploadOutcome> {
  const queue = photos.filter((p) => p.status !== 'done')
  const succeeded: string[] = []
  const failed: string[] = []
  let fatalError: string | undefined
  let cursor = 0

  async function worker() {
    while (cursor < queue.length) {
      if (fatalError) return
      const photo = queue[cursor++]
      cb.onStatus(photo.id, 'uploading')
      cb.onProgress(photo.id, 0)

      let lastError = 'errGeneric'
      let done = false

      for (let attempt = 1; attempt <= MAX_ATTEMPTS && !done; attempt++) {
        try {
          const file = await compressPhoto(photo.file)
          await postOne(file, { ...opts, photoId: photo.id }, cb)
          cb.onProgress(photo.id, 100)
          cb.onStatus(photo.id, 'done')
          succeeded.push(photo.id)
          done = true
        } catch (err) {
          if (err instanceof FatalUploadError) {
            fatalError = err.message
            lastError = err.message
            break
          }
          lastError = (err as Error).message === 'network' ? 'errNetwork' : 'errGeneric'
          if (attempt < MAX_ATTEMPTS) await sleep(attempt * 1200) // backoff
        }
      }

      if (!done) {
        cb.onStatus(photo.id, 'failed', lastError)
        failed.push(photo.id)
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, queue.length) }, () => worker()))

  return { succeeded, failed, fatalError }
}
