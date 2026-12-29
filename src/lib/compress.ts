/** Hard ceiling accepted from the file picker, before compression. */
export const MAX_INPUT_BYTES = 30 * 1024 * 1024 // 30 MB

/**
 * The serverless upload endpoint can accept about 4.5 MB of request body, so
 * every photo must come out of compression comfortably below that. 2.5 MB is
 * the target; 3.8 MB is the hard line we will not cross.
 */
const TARGET_MB = 2.5
const HARD_LIMIT_BYTES = 3.8 * 1024 * 1024
const MAX_DIMENSION = 2400
const FALLBACK_DIMENSION = 1600

export const ACCEPTED_MIME = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/heic',
  'image/heif',
  'image/webp',
]

export function isAcceptedImage(file: File): boolean {
  if (file.type && ACCEPTED_MIME.includes(file.type.toLowerCase())) return true
  // iOS sometimes hands over HEIC with an empty MIME type.
  return /\.(jpe?g|png|heic|heif|webp)$/i.test(file.name)
}

function rename(blob: Blob, original: File): File {
  return new File([blob], original.name, {
    type: blob.type || original.type,
    lastModified: original.lastModified,
  })
}

/**
 * Shrink a photo in the browser so a 12 MP phone picture does not take a minute
 * on a weak connection, and so it fits inside the upload endpoint's body limit.
 *
 * Falls back to the original file whenever compression is not possible — it
 * never loses the photo, it only declines to shrink it.
 */
export async function compressPhoto(file: File): Promise<File> {
  if (file.size <= 900 * 1024) return file

  try {
    // Loaded on demand: the page itself stays small on a slow connection.
    const { default: imageCompression } = await import('browser-image-compression')

    let out = await imageCompression(file, {
      maxSizeMB: TARGET_MB,
      maxWidthOrHeight: MAX_DIMENSION,
      useWebWorker: true,
      preserveExif: true,
      initialQuality: 0.85,
    })

    // Some photos resist the first pass; go smaller rather than fail the upload.
    if (out.size > HARD_LIMIT_BYTES) {
      out = await imageCompression(file, {
        maxSizeMB: 1.5,
        maxWidthOrHeight: FALLBACK_DIMENSION,
        useWebWorker: true,
        preserveExif: false,
        initialQuality: 0.75,
      })
    }

    if (out.size > 0 && out.size < file.size) return rename(out, file)
    return file
  } catch {
    return file
  }
}
