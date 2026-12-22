import { GoogleAuth } from 'google-auth-library'
import { getDriveRootFolderId } from './env'

export const DRIVE_FOLDER_MIME = 'application/vnd.google-apps.folder'
const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3'

export interface DriveItem {
  id: string
  name: string
  mimeType: string
  size?: number
  modifiedTime?: string
  parents?: string[]
  trashed?: boolean
}

export interface DriveChange {
  fileId: string
  removed?: boolean
  file?: DriveItem
}

export interface DriveChangesResult {
  changes: DriveChange[]
  newStartPageToken?: string
  nextPageToken?: string
}

export interface DriveClientAdapter {
  isConfigured(): boolean
  listChildren(folderId: string): Promise<DriveItem[]>
  getFileMetadata(fileId: string): Promise<DriveItem | null>
  findFileByName(nameOrToken: string, ext?: 'pdf' | 'dcm'): Promise<DriveItem | null>
  getStartPageToken(): Promise<string>
  getChangesSince(pageToken: string): Promise<DriveChangesResult>
  streamFile(fileId: string, rangeHeader?: string | null): Promise<Response>
}

let authInstance: GoogleAuth | null = null
let testAdapter: DriveClientAdapter | null = null

export function setDriveClientAdapterForTests(adapter: DriveClientAdapter | null): void {
  testAdapter = adapter
}

function getAuth(): GoogleAuth {
  if (!authInstance) {
    const rawJson = process.env.GOOGLE_DRIVE_SERVICE_ACCOUNT_JSON?.trim()
    const scopes = ['https://www.googleapis.com/auth/drive.readonly']
    if (rawJson) {
      const credentials = JSON.parse(rawJson)
      authInstance = new GoogleAuth({ credentials, scopes })
    } else {
      // Cloud Run Application Default Credentials (ADC)
      authInstance = new GoogleAuth({ scopes })
    }
  }
  return authInstance
}

async function getAccessToken(): Promise<string> {
  const client = await getAuth().getClient()
  const tokenRes = await client.getAccessToken()
  const token = typeof tokenRes === 'string' ? tokenRes : tokenRes?.token
  if (!token) {
    throw new Error('Unable to acquire Google Drive OAuth access token')
  }
  return token
}

function hasCredentialsConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_DRIVE_SERVICE_ACCOUNT_JSON?.trim() ||
      process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim() ||
      process.env.K_SERVICE // Cloud Run managed runtime (ADC available)
  )
}

function parseDriveItem(raw: Record<string, unknown>): DriveItem {
  return {
    id: String(raw.id || ''),
    name: String(raw.name || ''),
    mimeType: String(raw.mimeType || 'application/octet-stream'),
    size: raw.size !== undefined ? Number(raw.size) : undefined,
    modifiedTime: raw.modifiedTime ? String(raw.modifiedTime) : undefined,
    parents: Array.isArray(raw.parents) ? raw.parents.map(String) : undefined,
    trashed: Boolean(raw.trashed),
  }
}

const RETRYABLE_STATUSES = new Set([429, 500, 502, 503, 504])

async function fetchWithRetry(url: string, init: RequestInit, maxRetries = 4): Promise<Response> {
  let attempt = 0
  while (true) {
    const res = await fetch(url, init)
    if (res.ok || res.status === 206 || res.status === 404 || attempt >= maxRetries) {
      return res
    }
    let shouldRetry = RETRYABLE_STATUSES.has(res.status)
    if (!shouldRetry && res.status === 403) {
      const body = await res.clone().text().catch(() => '')
      shouldRetry = /rateLimitExceeded|userRateLimitExceeded/i.test(body)
    }
    if (!shouldRetry) {
      return res
    }
    const baseDelay = Math.min(5000, 350 * Math.pow(2, attempt))
    const jitter = Math.floor(Math.random() * 200)
    await new Promise((resolve) => setTimeout(resolve, baseDelay + jitter))
    attempt += 1
  }
}

const realAdapter: DriveClientAdapter = {
  isConfigured(): boolean {
    return Boolean(getDriveRootFolderId()) && hasCredentialsConfigured()
  },

  async listChildren(folderId: string): Promise<DriveItem[]> {
    const token = await getAccessToken()
    const out: DriveItem[] = []
    let pageToken: string | undefined

    do {
      const q = `'${folderId.replace(/'/g, "\\'")}' in parents and trashed = false`
      const params = new URLSearchParams({
        q,
        pageSize: '1000',
        supportsAllDrives: 'true',
        includeItemsFromAllDrives: 'true',
        fields: 'nextPageToken,files(id,name,mimeType,size,modifiedTime,parents,trashed)',
      })
      if (pageToken) params.set('pageToken', pageToken)

      const res = await fetchWithRetry(`${DRIVE_API_BASE}/files?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      })
      if (!res.ok) {
        const body = await res.text().catch(() => '')
        throw new Error(`Drive listChildren(${folderId}) failed: HTTP ${res.status} ${body.slice(0, 200)}`)
      }
      const data = (await res.json()) as {
        nextPageToken?: string
        files?: Record<string, unknown>[]
      }
      for (const f of data.files || []) {
        out.push(parseDriveItem(f))
      }
      pageToken = data.nextPageToken
    } while (pageToken)

    return out
  },

  async getFileMetadata(fileId: string): Promise<DriveItem | null> {
    const token = await getAccessToken()
    const params = new URLSearchParams({
      supportsAllDrives: 'true',
      fields: 'id,name,mimeType,size,modifiedTime,parents,trashed',
    })
    const res = await fetchWithRetry(`${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?${params.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    })
    if (res.status === 404) return null
    if (!res.ok) {
      const body = await res.text().catch(() => '')
      throw new Error(`Drive getFileMetadata(${fileId}) failed: HTTP ${res.status} ${body.slice(0, 200)}`)
    }
    const raw = (await res.json()) as Record<string, unknown>
    return parseDriveItem(raw)
  },

  async findFileByName(nameOrToken: string, ext?: 'pdf' | 'dcm'): Promise<DriveItem | null> {
    const token = await getAccessToken()
    const escaped = nameOrToken.replace(/['\\]/g, '\\$&')
    const parts = [`name contains '${escaped}'`, 'trashed = false', `mimeType != '${DRIVE_FOLDER_MIME}'`]
    if (ext === 'pdf') parts.push("name contains '.pdf'")
    if (ext === 'dcm') parts.push("name contains '.dcm'")
    const params = new URLSearchParams({
      q: parts.join(' and '),
      pageSize: '10',
      supportsAllDrives: 'true',
      includeItemsFromAllDrives: 'true',
      fields: 'files(id,name,mimeType,size,modifiedTime,parents,trashed)',
    })
    const res = await fetch(`${DRIVE_API_BASE}/files?${params.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    })
    if (!res.ok) return null
    const data = (await res.json()) as { files?: Record<string, unknown>[] }
    const first = (data.files || [])[0]
    return first ? parseDriveItem(first) : null
  },

  async getStartPageToken(): Promise<string> {
    const token = await getAccessToken()
    const params = new URLSearchParams({ supportsAllDrives: 'true' })
    const res = await fetchWithRetry(`${DRIVE_API_BASE}/changes/startPageToken?${params.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    })
    if (!res.ok) {
      throw new Error(`Drive getStartPageToken failed: HTTP ${res.status}`)
    }
    const data = (await res.json()) as { startPageToken: string }
    return data.startPageToken
  },

  async getChangesSince(pageToken: string): Promise<DriveChangesResult> {
    const token = await getAccessToken()
    const changes: DriveChange[] = []
    let currentToken: string | undefined = pageToken
    let newStartPageToken: string | undefined

    while (currentToken) {
      const params = new URLSearchParams({
        pageToken: currentToken,
        pageSize: '1000',
        supportsAllDrives: 'true',
        includeItemsFromAllDrives: 'true',
        fields: 'nextPageToken,newStartPageToken,changes(fileId,removed,file(id,name,mimeType,size,modifiedTime,parents,trashed))',
      })
      const res = await fetchWithRetry(`${DRIVE_API_BASE}/changes?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      })
      if (!res.ok) {
        throw new Error(`Drive getChangesSince failed: HTTP ${res.status}`)
      }
      const data = (await res.json()) as {
        nextPageToken?: string
        newStartPageToken?: string
        changes?: Array<{ fileId: string; removed?: boolean; file?: Record<string, unknown> }>
      }
      for (const ch of data.changes || []) {
        changes.push({
          fileId: ch.fileId,
          removed: Boolean(ch.removed),
          file: ch.file ? parseDriveItem(ch.file) : undefined,
        })
      }
      if (data.newStartPageToken) {
        newStartPageToken = data.newStartPageToken
        break
      }
      currentToken = data.nextPageToken
    }

    return { changes, newStartPageToken }
  },

  async streamFile(fileId: string, rangeHeader?: string | null): Promise<Response> {
    const token = await getAccessToken()
    const headers: Record<string, string> = {
      Authorization: `Bearer ${token}`,
    }
    if (rangeHeader) {
      headers['Range'] = rangeHeader
    }
    const params = new URLSearchParams({
      alt: 'media',
      supportsAllDrives: 'true',
    })
    return fetchWithRetry(`${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?${params.toString()}`, {
      headers,
      cache: 'no-store',
    })
  },
}

function activeAdapter(): DriveClientAdapter {
  return testAdapter || realAdapter
}

export function isDriveConfigured(): boolean {
  return activeAdapter().isConfigured()
}

export async function listChildren(folderId: string): Promise<DriveItem[]> {
  return activeAdapter().listChildren(folderId)
}

export async function getFileMetadata(fileId: string): Promise<DriveItem | null> {
  return activeAdapter().getFileMetadata(fileId)
}

export async function findDriveFileByName(nameOrToken: string, ext?: 'pdf' | 'dcm'): Promise<DriveItem | null> {
  return activeAdapter().findFileByName(nameOrToken, ext)
}

export async function getStartPageToken(): Promise<string> {
  return activeAdapter().getStartPageToken()
}

export async function getChangesSince(pageToken: string): Promise<DriveChangesResult> {
  return activeAdapter().getChangesSince(pageToken)
}

export async function streamDriveFile(fileId: string, rangeHeader?: string | null): Promise<Response> {
  return activeAdapter().streamFile(fileId, rangeHeader)
}
