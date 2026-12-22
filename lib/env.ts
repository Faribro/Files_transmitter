/**
 * Pure URL-aware extractor for Google Drive folders, Google Sheets, Drive files, or raw IDs.
 * Supports:
 * - https://drive.google.com/drive/folders/<ID>?...
 * - https://docs.google.com/spreadsheets/d/<ID>/edit...
 * - https://drive.google.com/file/d/<ID>/view...
 * - raw ID strings
 */
export function normalizeGoogleResourceInput(value: string): string {
  const trimmed = (value || '').trim()
  if (!trimmed) return ''

  const folderMatch = trimmed.match(/\/drive\/(?:u\/\d+\/)?folders\/([a-zA-Z0-9_-]+)/)
  if (folderMatch) return folderMatch[1]

  const sheetMatch = trimmed.match(/\/spreadsheets\/(?:u\/\d+\/)?d\/([a-zA-Z0-9_-]+)/)
  if (sheetMatch) return sheetMatch[1]

  const fileMatch = trimmed.match(/\/file\/(?:u\/\d+\/)?d\/([a-zA-Z0-9_-]+)/)
  if (fileMatch) return fileMatch[1]

  return trimmed.split(/[?#]/)[0].trim()
}

export interface NamedGoogleResource {
  name?: string
  id: string
}

function parseResourceList(raw: string): NamedGoogleResource[] {
  if (!raw) return []
  return raw
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => {
      const eqIdx = entry.indexOf('=')
      if (eqIdx > 0 && !entry.slice(0, eqIdx).includes('://')) {
        const name = entry.slice(0, eqIdx).trim()
        const id = normalizeGoogleResourceInput(entry.slice(eqIdx + 1))
        return { name, id }
      }
      return { id: normalizeGoogleResourceInput(entry) }
    })
    .filter((item) => Boolean(item.id))
}

export function getDriveRootFolderId(): string {
  return normalizeGoogleResourceInput(process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID || '')
}

export function getDriveSyncIntervalMs(): number {
  const raw = Number(process.env.DRIVE_SYNC_INTERVAL_MS || '900000')
  return Number.isFinite(raw) && raw >= 30_000 ? raw : 900_000
}

export function getDriveIndexDbPath(): string {
  return process.env.DRIVE_INDEX_DB_PATH || '/tmp/drive_index.db'
}

export function getDriveExcludedFolders(): Set<string> {
  const raw = process.env.GOOGLE_DRIVE_EXCLUDED_FOLDERS || ''
  return new Set(
    raw
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
  )
}

export function getTrackerSheetConfigs(): NamedGoogleResource[] {
  return parseResourceList(process.env.GOOGLE_TRACKER_SHEET_IDS || '')
}

export function getTrackerSheetIds(): string[] {
  return getTrackerSheetConfigs().map((c) => c.id)
}

export function getMasterRegisterSheetConfigs(): NamedGoogleResource[] {
  return parseResourceList(process.env.GOOGLE_MASTER_REGISTER_SHEET_IDS || '')
}
