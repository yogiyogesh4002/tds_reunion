/** Event configuration, stored as a JSON file inside the Drive folder. */
export interface EventSettings {
  title: string
  title_ta: string
  description: string
  description_ta: string
  cover_file_id: string | null
  upload_deadline: string | null
  max_photos_per_upload: number
  is_active: boolean
}

/** One photo as the organiser's gallery sees it. */
export interface PhotoRecord {
  /** Google Drive file id. */
  id: string
  contributor_name: string
  original_filename: string
  file_size: number
  mime_type: string
  uploaded_at: string
}

/** A photo the guest has picked but not yet sent. */
export type SelectionStatus = 'ready' | 'uploading' | 'done' | 'failed'

export interface SelectedPhoto {
  /** Stable client-side id, used as React key and for dedupe. */
  id: string
  file: File
  previewUrl: string
  status: SelectionStatus
  progress: number
  error?: string
}

export interface UploadStats {
  total_photos: number
  total_bytes: number
  contributors: number
  last_upload_at: string | null
}
