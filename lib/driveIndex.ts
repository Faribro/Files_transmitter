import fs from 'node:fs'
import path from 'node:path'
import Database from 'better-sqlite3'
import {
  DRIVE_FOLDER_MIME,
  findDriveFileByName,
  getChangesSince,
  getFileMetadata,
  getStartPageToken,
  isDriveConfigured,
  listChildren,
  type DriveItem,
} from './driveClient'
import {
  getDriveExcludedFolders,
  getDriveIndexDbPath,
  getDriveRootFolderId,
  getDriveSyncIntervalMs,
} from './env'

export interface DriveNodeRow {
  id: string
  parent_id: string | null
  name: string
  mime_type: string
  file_ext: string
  size_bytes: number
  modified_time: string
  path_segments: string
  is_quarantine: number
}

export interface BreadcrumbItem {
  id: string
  name: string
}

export interface FolderSummary {
  id: string
  name: string
  totalFiles: number
  dcmCount: number
  pdfCount: number
  otherFilesCount: number
  childFolderCount: number
  sizeBytes: number
  modifiedTime: string
  isQuarantine: boolean
}

export interface DriveFileSummary {
  id: string
  name: string
  ext: string
  mimeType: string
  sizeBytes: number
  modifiedTime: string
  viewUrl: string
  downloadUrl: string
}

export interface MissingBreakdownEntry {
  id: string
  name: string
  conducted: number
  ready: number
  missingTotal: number
  missingDcm: number
  missingPdf: number
  queueSharePercent: number
  hasTargetBaseline: boolean
}

export interface HeatmapBucket {
  key: string
  label: string
  totalFiles: number
  dcmCount: number
  pdfCount: number
  days: Array<{ date: string; count: number; intensity: 0 | 1 | 2 | 3 | 4 }>
}

export interface DriveTreeResponse {
  configured: boolean
  message?: string
  currentFolder: {
    id: string
    name: string
    depth: number
    isRoot: boolean
    breadcrumbs: BreadcrumbItem[]
  }
  kpis: {
    totalConducted: number
    readyInDrive: number
    matchedReady: number
    extrasCount: number
    pdfCount: number
    dcmCount: number
    missingTotal: number
    syncPercent: number
    hasTargetBaseline: boolean
    childBreakdownLabel: string
    pdfBreakdownLabel: string
    dcmBreakdownLabel: string
  }
  folders: FolderSummary[]
  files: DriveFileSummary[]
  missingBreakdown: MissingBreakdownEntry[]
  heatmap: HeatmapBucket[]
  telemetry: {
    totalStorageBytes: number
    lastSyncedAt: string | null
    syncDurationMs: number
    streamRateMbps: number
    brokenLinksCount: number
    apiVersion: string
    indexedNodeCount: number
  }
}

let indexDb: Database.Database | null = null
let activeSyncPromise: Promise<{
  mode: 'full' | 'incremental' | 'skipped'
  durationMs: number
  indexedNodes: number
  lastSyncedAt: string
}> | null = null

export function resetDriveIndexForTests(): void {
  if (indexDb) {
    try {
      indexDb.close()
    } catch {
      // ignore
    }
  }
  indexDb = null
  activeSyncPromise = null
}

function getIndexDb(): Database.Database {
  if (!indexDb) {
    const dbPath = getDriveIndexDbPath()
    fs.mkdirSync(path.dirname(dbPath), { recursive: true })
    indexDb = new Database(dbPath)
    indexDb.pragma('journal_mode = WAL')
    indexDb.exec(`
      CREATE TABLE IF NOT EXISTS drive_nodes (
        id TEXT PRIMARY KEY,
        parent_id TEXT,
        name TEXT NOT NULL,
        mime_type TEXT NOT NULL,
        file_ext TEXT NOT NULL DEFAULT '',
        size_bytes INTEGER NOT NULL DEFAULT 0,
        modified_time TEXT NOT NULL DEFAULT '',
        path_segments TEXT NOT NULL DEFAULT '[]',
        is_quarantine INTEGER NOT NULL DEFAULT 0
      );
      CREATE INDEX IF NOT EXISTS idx_drive_nodes_parent ON drive_nodes(parent_id);
      CREATE INDEX IF NOT EXISTS idx_drive_nodes_ext ON drive_nodes(file_ext);
      CREATE TABLE IF NOT EXISTS sync_meta (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
    `)
  }
  return indexDb
}

function getMeta(db: Database.Database, key: string): string | null {
  const row = db.prepare('SELECT value FROM sync_meta WHERE key = ?').get(key) as
    | { value: string }
    | undefined
  return row ? row.value : null
}

function setMeta(db: Database.Database, key: string, value: string): void {
  db.prepare(
    'INSERT INTO sync_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
  ).run(key, value)
}

function detectExt(item: DriveItem): string {
  if (item.mimeType === DRIVE_FOLDER_MIME) return 'folder'
  const m = item.name.toLowerCase().match(/\.([a-z0-9]+)$/)
  if (m) return m[1]
  if (item.mimeType === 'application/pdf') return 'pdf'
  if (item.mimeType === 'application/dicom') return 'dcm'
  return ''
}

export function isExcludedFolderName(name: string): boolean {
  const trimmed = (name || '').trim()
  if (!trimmed) return false
  if (trimmed.startsWith('_')) return true
  const excluded = getDriveExcludedFolders()
  return excluded.has(trimmed.toLowerCase())
}

function isQuarantineName(name: string): boolean {
  return isExcludedFolderName(name)
}

function upsertNode(
  db: Database.Database,
  item: DriveItem,
  parentId: string | null,
  pathSegments: string[],
  parentQuarantine: boolean
): void {
  const isQ = parentQuarantine || isQuarantineName(item.name) ? 1 : 0
  db.prepare(
    `INSERT INTO drive_nodes (id, parent_id, name, mime_type, file_ext, size_bytes, modified_time, path_segments, is_quarantine)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       parent_id = excluded.parent_id,
       name = excluded.name,
       mime_type = excluded.mime_type,
       file_ext = excluded.file_ext,
       size_bytes = excluded.size_bytes,
       modified_time = excluded.modified_time,
       path_segments = excluded.path_segments,
       is_quarantine = excluded.is_quarantine`
  ).run(
    item.id,
    parentId,
    item.name,
    item.mimeType,
    detectExt(item),
    Number(item.size || 0),
    item.modifiedTime || '',
    JSON.stringify(pathSegments),
    isQ
  )
}

function deleteSubtree(db: Database.Database, rootId: string): void {
  const children = db.prepare('SELECT id FROM drive_nodes WHERE parent_id = ?').all(rootId) as Array<{
    id: string
  }>
  for (const ch of children) {
    deleteSubtree(db, ch.id)
  }
  db.prepare('DELETE FROM drive_nodes WHERE id = ?').run(rootId)
}

export async function syncDriveIndex(options?: { full?: boolean }): Promise<{
  mode: 'full' | 'incremental' | 'skipped'
  durationMs: number
  indexedNodes: number
  lastSyncedAt: string
}> {
  if (activeSyncPromise) {
    return activeSyncPromise
  }
  activeSyncPromise = runSyncDriveIndex(options).finally(() => {
    activeSyncPromise = null
  })
  return activeSyncPromise
}

async function runSyncDriveIndex(options?: { full?: boolean }): Promise<{
  mode: 'full' | 'incremental' | 'skipped'
  durationMs: number
  indexedNodes: number
  lastSyncedAt: string
}> {
  const start = Date.now()
  if (!isDriveConfigured()) {
    return {
      mode: 'skipped',
      durationMs: 0,
      indexedNodes: 0,
      lastSyncedAt: new Date().toISOString(),
    }
  }

  const db = getIndexDb()
  const rootId = getDriveRootFolderId()
  const existingToken = options?.full ? null : getMeta(db, 'start_page_token')
  const existingRoot = options?.full ? null : db.prepare('SELECT id FROM drive_nodes WHERE id = ?').get(rootId)

  let mode: 'full' | 'incremental' = 'full'

  if (existingToken && existingRoot) {
    mode = 'incremental'
    const chRes = await getChangesSince(existingToken)
    const tx = db.transaction(() => {
      for (const ch of chRes.changes) {
        if (ch.removed || ch.file?.trashed) {
          deleteSubtree(db, ch.fileId)
        } else if (ch.file) {
          const parentId = ch.file.parents?.[0] || null
          const parentRow = parentId
            ? (db.prepare('SELECT path_segments, is_quarantine FROM drive_nodes WHERE id = ?').get(parentId) as
                | { path_segments: string; is_quarantine: number }
                | undefined)
            : undefined
          // Only track items anchored inside our indexed tree or root
          if (parentRow || ch.file.id === rootId) {
            const parentPath = parentRow ? (JSON.parse(parentRow.path_segments) as string[]) : []
            const segs = [...parentPath, ch.file.name]
            upsertNode(db, ch.file, parentId, segs, Boolean(parentRow?.is_quarantine))
          }
        }
      }
      if (chRes.newStartPageToken) {
        setMeta(db, 'start_page_token', chRes.newStartPageToken)
      }
    })
    tx()
  } else {
    const startPageToken = await getStartPageToken().catch(() => '')
    const rootMeta = (await getFileMetadata(rootId)) || {
      id: rootId,
      name: 'Root',
      mimeType: DRIVE_FOLDER_MIME,
    }

    const nodesToInsert: Array<{
      item: DriveItem
      parentId: string | null
      pathSegments: string[]
      parentQuarantine: boolean
    }> = [{ item: rootMeta, parentId: null, pathSegments: [rootMeta.name], parentQuarantine: false }]

    const queue: Array<{ id: string; pathSegments: string[]; isQuarantine: boolean }> = [
      { id: rootId, pathSegments: [rootMeta.name], isQuarantine: false },
    ]
    const visited = new Set<string>([rootId])
    const CONCURRENCY = 6

    while (queue.length > 0) {
      const batch = queue.splice(0, CONCURRENCY)
      const results = await Promise.all(
        batch.map(async (entry) => ({
          entry,
          children: await listChildren(entry.id),
        }))
      )
      for (const { entry, children } of results) {
        for (const ch of children) {
          if (visited.has(ch.id)) continue
          visited.add(ch.id)
          const segs = [...entry.pathSegments, ch.name]
          const isQ = entry.isQuarantine || isQuarantineName(ch.name)
          nodesToInsert.push({
            item: ch,
            parentId: entry.id,
            pathSegments: segs,
            parentQuarantine: entry.isQuarantine,
          })
          if (ch.mimeType === DRIVE_FOLDER_MIME) {
            queue.push({ id: ch.id, pathSegments: segs, isQuarantine: isQ })
          }
        }
      }
    }

    const tx = db.transaction(() => {
      db.prepare('DELETE FROM drive_nodes').run()
      for (const n of nodesToInsert) {
        upsertNode(db, n.item, n.parentId, n.pathSegments, n.parentQuarantine)
      }
      if (startPageToken) {
        setMeta(db, 'start_page_token', startPageToken)
      }
    })
    tx()
  }

  const durationMs = Date.now() - start
  const nowIso = new Date().toISOString()
  setMeta(db, 'last_synced_at', nowIso)
  setMeta(db, 'sync_duration_ms', String(durationMs))

  const countRow = db.prepare('SELECT COUNT(*) AS cnt FROM drive_nodes').get() as { cnt: number }
  let dbBytes = 0
  try {
    dbBytes = fs.statSync(getDriveIndexDbPath()).size
  } catch {
    dbBytes = 0
  }
  console.info(
    `[driveIndex] sync complete mode=${mode} durationMs=${durationMs} nodes=${countRow.cnt} dbBytes=${dbBytes}`
  )
  return {
    mode,
    durationMs,
    indexedNodes: countRow.cnt,
    lastSyncedAt: nowIso,
  }
}

async function ensureFreshIndex(): Promise<void> {
  if (!isDriveConfigured()) return
  const db = getIndexDb()
  const rootId = getDriveRootFolderId()
  const hasRoot = Boolean(db.prepare('SELECT id FROM drive_nodes WHERE id = ?').get(rootId))
  const lastSync = getMeta(db, 'last_synced_at')
  const isStale = !lastSync || Date.now() - new Date(lastSync).getTime() > getDriveSyncIntervalMs()

  if (!hasRoot || isStale) {
    await syncDriveIndex({ full: !hasRoot })
  }
}

/**
 * Reconciles a visited folder's direct children live against Google Drive API v3
 * so newly added, renamed, moved, or deleted folders reflect immediately.
 */
async function reconcileFolderLive(db: Database.Database, folderId: string): Promise<DriveItem[]> {
  const liveChildren = await listChildren(folderId)
  const parentRow = db.prepare('SELECT path_segments, is_quarantine FROM drive_nodes WHERE id = ?').get(folderId) as
    | { path_segments: string; is_quarantine: number }
    | undefined
  const parentPath = parentRow ? (JSON.parse(parentRow.path_segments) as string[]) : []
  const parentQ = Boolean(parentRow?.is_quarantine)

  const existingChildren = db
    .prepare('SELECT id, mime_type FROM drive_nodes WHERE parent_id = ?')
    .all(folderId) as Array<{ id: string; mime_type: string }>
  const liveIds = new Set(liveChildren.map((c) => c.id))

  const tx = db.transaction(() => {
    for (const ex of existingChildren) {
      if (!liveIds.has(ex.id)) {
        deleteSubtree(db, ex.id)
      }
    }
    for (const ch of liveChildren) {
      upsertNode(db, ch, folderId, [...parentPath, ch.name], parentQ)
    }
  })
  tx()

  return liveChildren
}

function buildSubtreeStats(
  nodes: DriveNodeRow[],
  includeQuarantine: boolean
): Map<string, { dcm: number; pdf: number; other: number; bytes: number; childFolders: number }> {
  const byParent = new Map<string, DriveNodeRow[]>()
  for (const n of nodes) {
    if (!includeQuarantine && n.is_quarantine === 1) continue
    const key = n.parent_id || '__ROOT__'
    const arr = byParent.get(key)
    if (arr) arr.push(n)
    else byParent.set(key, [n])
  }

  const stats = new Map<
    string,
    { dcm: number; pdf: number; other: number; bytes: number; childFolders: number }
  >()

  function visit(id: string): { dcm: number; pdf: number; other: number; bytes: number; childFolders: number } {
    const cached = stats.get(id)
    if (cached) return cached
    let dcm = 0
    let pdf = 0
    let other = 0
    let bytes = 0
    let childFolders = 0

    for (const ch of byParent.get(id) || []) {
      if (ch.mime_type === DRIVE_FOLDER_MIME) {
        childFolders += 1
        const sub = visit(ch.id)
        dcm += sub.dcm
        pdf += sub.pdf
        other += sub.other
        bytes += sub.bytes
      } else {
        bytes += ch.size_bytes
        if (ch.file_ext === 'dcm' || ch.file_ext === 'dicom') dcm += 1
        else if (ch.file_ext === 'pdf') pdf += 1
        else other += 1
      }
    }
    const res = { dcm, pdf, other, bytes, childFolders }
    stats.set(id, res)
    return res
  }

  for (const n of nodes) {
    if (n.mime_type === DRIVE_FOLDER_MIME) {
      visit(n.id)
    }
  }
  return stats
}

function buildBreadcrumbs(db: Database.Database, folderId: string, rootId: string): BreadcrumbItem[] {
  const trail: BreadcrumbItem[] = []
  let currId: string | null = folderId
  const seen = new Set<string>()
  while (currId && !seen.has(currId)) {
    seen.add(currId)
    const row = db
      .prepare('SELECT id, parent_id, name FROM drive_nodes WHERE id = ?')
      .get(currId) as { id: string; parent_id: string | null; name: string } | undefined
    if (!row) break
    trail.unshift({ id: row.id, name: row.name })
    if (row.id === rootId) break
    currId = row.parent_id
  }
  if (trail.length === 0) {
    trail.push({ id: rootId, name: 'Root' })
  }
  return trail
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function parseMonthKeyFromSegment(seg: string): string | null {
  const iso = seg.match(/\b(20\d{2})[-_](\d{2})\b/)
  if (iso) return `${iso[1]}-${iso[2]}`
  const named = seg.match(
    /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s*(20\d{2})\b/i
  )
  if (named) {
    const idx = MONTH_NAMES.findIndex((m) => named[1].toLowerCase().startsWith(m.toLowerCase()))
    if (idx >= 0) return `${named[2]}-${String(idx + 1).padStart(2, '0')}`
  }
  return null
}

function buildDynamicHeatmap(nodes: DriveNodeRow[], includeQuarantine: boolean): HeatmapBucket[] {
  const buckets = new Map<string, { total: number; dcm: number; pdf: number; days: Map<string, number> }>()

  for (const n of nodes) {
    if (n.mime_type === DRIVE_FOLDER_MIME) continue
    if (!includeQuarantine && n.is_quarantine === 1) continue
    if (n.file_ext !== 'dcm' && n.file_ext !== 'dicom' && n.file_ext !== 'pdf') continue

    const segs = JSON.parse(n.path_segments || '[]') as string[]
    let monthKey: string | null = null
    let dateKey = ''
    for (const s of segs) {
      const dm = s.match(/\b(20\d{2}-\d{2}-\d{2})\b/)
      if (dm) {
        dateKey = dm[1]
        monthKey = dm[1].slice(0, 7)
      } else if (!monthKey) {
        monthKey = parseMonthKeyFromSegment(s)
      }
    }
    if (!monthKey && n.modified_time && n.modified_time.length >= 7) {
      monthKey = n.modified_time.slice(0, 7)
      dateKey = n.modified_time.slice(0, 10)
    }
    if (!monthKey) continue
    if (!dateKey) dateKey = `${monthKey}-01`

    let entry = buckets.get(monthKey)
    if (!entry) {
      entry = { total: 0, dcm: 0, pdf: 0, days: new Map() }
      buckets.set(monthKey, entry)
    }
    entry.total += 1
    if (n.file_ext === 'pdf') entry.pdf += 1
    else entry.dcm += 1
    entry.days.set(dateKey, (entry.days.get(dateKey) || 0) + 1)
  }

  return Array.from(buckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, entry]) => {
      const [y, m] = key.split('-')
      const mIdx = Math.max(0, Math.min(11, Number(m) - 1))
      const maxDay = Math.max(1, ...Array.from(entry.days.values()))
      const days = Array.from(entry.days.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, count]) => {
          const ratio = count / maxDay
          const intensity: 0 | 1 | 2 | 3 | 4 =
            count === 0 ? 0 : ratio > 0.75 ? 4 : ratio > 0.5 ? 3 : ratio > 0.25 ? 2 : 1
          return { date, count, intensity }
        })
      return {
        key,
        label: `${MONTH_NAMES[mIdx]} ${y.slice(-2)}`,
        totalFiles: entry.total,
        dcmCount: entry.dcm,
        pdfCount: entry.pdf,
        days,
      }
    })
}

export async function getDriveTreeView(params: {
  folderId?: string | null
  includeQuarantine?: boolean
}): Promise<DriveTreeResponse> {
  const rootId = getDriveRootFolderId()
  if (!isDriveConfigured() || !rootId) {
    return {
      configured: false,
      message:
        'Google Drive is not configured. Set GOOGLE_DRIVE_ROOT_FOLDER_ID and service account credentials (or Cloud Run ADC) to load live Drive data.',
      currentFolder: {
        id: '',
        name: 'Drive Root',
        depth: 0,
        isRoot: true,
        breadcrumbs: [{ id: '', name: 'Drive Root' }],
      },
      kpis: {
        totalConducted: 0,
        readyInDrive: 0,
        matchedReady: 0,
        extrasCount: 0,
        pdfCount: 0,
        dcmCount: 0,
        missingTotal: 0,
        syncPercent: 0,
        hasTargetBaseline: false,
        childBreakdownLabel: 'Configure Drive credentials to view live counts',
        pdfBreakdownLabel: 'Awaiting Drive connection',
        dcmBreakdownLabel: 'Awaiting Drive connection',
      },
      folders: [],
      files: [],
      missingBreakdown: [],
      heatmap: [],
      telemetry: {
        totalStorageBytes: 0,
        lastSyncedAt: null,
        syncDurationMs: 0,
        streamRateMbps: 0,
        brokenLinksCount: 0,
        apiVersion: 'Drive API v3',
        indexedNodeCount: 0,
      },
    }
  }

  await ensureFreshIndex()
  const db = getIndexDb()
  const targetFolderId = params.folderId?.trim() || rootId
  const includeQuarantine = Boolean(params.includeQuarantine)

  // Always reconcile the active folder live so adds/renames/moves/deletes show immediately
  const liveChildren = await reconcileFolderLive(db, targetFolderId)

  const allNodes = db.prepare('SELECT * FROM drive_nodes').all() as DriveNodeRow[]
  const stats = buildSubtreeStats(allNodes, includeQuarantine)
  const breadcrumbs = buildBreadcrumbs(db, targetFolderId, rootId)
  const currentRow = allNodes.find((n) => n.id === targetFolderId)
  const currentStats = stats.get(targetFolderId) || {
    dcm: 0,
    pdf: 0,
    other: 0,
    bytes: 0,
    childFolders: 0,
  }

  const folders: FolderSummary[] = liveChildren
    .filter((c) => c.mimeType === DRIVE_FOLDER_MIME)
    .filter((c) => includeQuarantine || !isQuarantineName(c.name))
    .map((c) => {
      const s = stats.get(c.id) || { dcm: 0, pdf: 0, other: 0, bytes: 0, childFolders: 0 }
      return {
        id: c.id,
        name: c.name,
        totalFiles: s.dcm + s.pdf + s.other,
        dcmCount: s.dcm,
        pdfCount: s.pdf,
        otherFilesCount: s.other,
        childFolderCount: s.childFolders,
        sizeBytes: s.bytes,
        modifiedTime: c.modifiedTime || '',
        isQuarantine: isQuarantineName(c.name),
      }
    })
    .sort((a, b) => a.name.localeCompare(b.name))

  const files: DriveFileSummary[] = liveChildren
    .filter((c) => c.mimeType !== DRIVE_FOLDER_MIME)
    .map((c) => {
      const ext = detectExt(c)
      const isDcm = ext === 'dcm' || ext === 'dicom'
      const isPdf = ext === 'pdf'
      const endpoint = isDcm ? 'dicom' : 'pdf'
      return {
        id: c.id,
        name: c.name,
        ext,
        mimeType: c.mimeType,
        sizeBytes: Number(c.size || 0),
        modifiedTime: c.modifiedTime || '',
        viewUrl: isDcm || isPdf ? `/api/v1/files/${endpoint}?driveFileId=${encodeURIComponent(c.id)}` : '',
        downloadUrl: isDcm || isPdf ? `/api/v1/files/${endpoint}?driveFileId=${encodeURIComponent(c.id)}&download=1` : '',
      }
    })
    .sort((a, b) => a.name.localeCompare(b.name))

  const readyInDrive = currentStats.dcm + currentStats.pdf
  const pdfLabelParts = folders.slice(0, 4).map((f) => `${f.name}: ${f.pdfCount.toLocaleString()}`)
  const dcmLabelParts = folders.slice(0, 4).map((f) => `${f.name}: ${f.dcmCount.toLocaleString()}`)

  const missingBreakdown: MissingBreakdownEntry[] = folders.map((f) => ({
    id: f.id,
    name: f.name,
    conducted: f.totalFiles,
    ready: f.dcmCount + f.pdfCount,
    missingTotal: 0,
    missingDcm: 0,
    missingPdf: 0,
    queueSharePercent: 0,
    hasTargetBaseline: false,
  }))

  const lastSyncedAt = getMeta(db, 'last_synced_at')
  const syncDurationMs = Number(getMeta(db, 'sync_duration_ms') || '0')
  const rootStats = stats.get(rootId) || currentStats
  const streamRateMbps =
    syncDurationMs > 0 ? Math.round(((rootStats.bytes / 1_048_576) / (syncDurationMs / 1000)) * 10) / 10 : 0

  return {
    configured: true,
    currentFolder: {
      id: targetFolderId,
      name: currentRow?.name || breadcrumbs[breadcrumbs.length - 1]?.name || 'Root',
      depth: Math.max(0, breadcrumbs.length - 1),
      isRoot: targetFolderId === rootId,
      breadcrumbs,
    },
    kpis: {
      totalConducted: readyInDrive,
      readyInDrive,
      matchedReady: readyInDrive,
      extrasCount: 0,
      pdfCount: currentStats.pdf,
      dcmCount: currentStats.dcm,
      missingTotal: 0,
      syncPercent: readyInDrive > 0 ? 100 : 0,
      hasTargetBaseline: false,
      childBreakdownLabel: `Matched: ${readyInDrive.toLocaleString()} | Extras: 0`,
      pdfBreakdownLabel:
        pdfLabelParts.length > 0 ? pdfLabelParts.join(' | ') : `${currentStats.pdf.toLocaleString()} PDF files in folder`,
      dcmBreakdownLabel:
        dcmLabelParts.length > 0 ? dcmLabelParts.join(' | ') : `${currentStats.dcm.toLocaleString()} DICOM files in folder`,
    },
    folders,
    files,
    missingBreakdown,
    heatmap: buildDynamicHeatmap(allNodes, includeQuarantine),
    telemetry: {
      totalStorageBytes: rootStats.bytes,
      lastSyncedAt,
      syncDurationMs,
      streamRateMbps,
      brokenLinksCount: 0,
      apiVersion: 'Drive API v3',
      indexedNodeCount: allNodes.length,
    },
  }
}

export async function listDriveFolderFilesRecursive(folderId: string): Promise<Array<{ id: string; name: string; relativePath: string }>> {
  const out: Array<{ id: string; name: string; relativePath: string }> = []
  const queue: Array<{ id: string; prefix: string }> = [{ id: folderId, prefix: '' }]
  while (queue.length > 0) {
    const curr = queue.shift()!
    const children = await listChildren(curr.id)
    for (const ch of children) {
      const rel = curr.prefix ? `${curr.prefix}/${ch.name}` : ch.name
      if (ch.mimeType === DRIVE_FOLDER_MIME) {
        queue.push({ id: ch.id, prefix: rel })
      } else {
        out.push({ id: ch.id, name: ch.name, relativePath: rel })
      }
    }
  }
  return out
}

export async function resolveDriveFileNode(params: {
  driveFileId?: string | null
  patientId?: string | null
  filename?: string | null
  kind: 'dicom' | 'pdf'
}): Promise<{ id: string; name: string; sizeBytes: number } | null> {
  const { driveFileId, patientId, filename, kind } = params
  const extFilter = kind === 'pdf' ? 'pdf' : 'dcm'
  const db = getIndexDb()

  if (driveFileId) {
    const cached = db
      .prepare('SELECT id, name, size_bytes FROM drive_nodes WHERE id = ? AND mime_type != ? LIMIT 1')
      .get(driveFileId, DRIVE_FOLDER_MIME) as { id: string; name: string; size_bytes: number } | undefined
    if (cached) {
      return { id: cached.id, name: cached.name, sizeBytes: cached.size_bytes }
    }
    if (isDriveConfigured()) {
      const meta = await getFileMetadata(driveFileId)
      if (meta && !meta.trashed && meta.mimeType !== DRIVE_FOLDER_MIME) {
        return { id: meta.id, name: meta.name, sizeBytes: Number(meta.size || 0) }
      }
    }
    return null
  }

  const extClause = kind === 'pdf' ? "file_ext = 'pdf'" : "file_ext IN ('dcm', 'dicom')"
  const needles = [filename, patientId].map((s) => (s || '').trim()).filter(Boolean)

  for (const needle of needles) {
    const like = `%${needle}%`
    const row = db
      .prepare(
        `SELECT id, name, size_bytes FROM drive_nodes
         WHERE mime_type != ? AND ${extClause} AND is_quarantine = 0
           AND (name = ? OR name LIKE ? OR path_segments LIKE ?)
         ORDER BY CASE WHEN name = ? THEN 0 ELSE 1 END
         LIMIT 1`
      )
      .get(DRIVE_FOLDER_MIME, needle, like, like, needle) as
      | { id: string; name: string; size_bytes: number }
      | undefined
    if (row) {
      return { id: row.id, name: row.name, sizeBytes: row.size_bytes }
    }
  }

  if (isDriveConfigured()) {
    for (const needle of needles) {
      const live = await findDriveFileByName(needle, extFilter)
      if (live && !live.trashed) {
        return { id: live.id, name: live.name, sizeBytes: Number(live.size || 0) }
      }
    }
  }

  return null
}

export function listIndexedDriveFiles(params: {
  facility?: string
  month?: string
  date?: string
  fileTypes?: ('all' | 'dcm' | 'pdf')[]
  limit?: number
  offset?: number
}): DriveNodeRow[] {
  const db = getIndexDb()
  const conds: string[] = ['mime_type != ?', 'is_quarantine = 0']
  const args: unknown[] = [DRIVE_FOLDER_MIME]

  const ft = params.fileTypes || ['all']
  if (!ft.includes('all')) {
    const exts: string[] = []
    if (ft.includes('dcm')) exts.push("'dcm'", "'dicom'")
    if (ft.includes('pdf')) exts.push("'pdf'")
    if (exts.length > 0) conds.push(`file_ext IN (${exts.join(',')})`)
  } else {
    conds.push("file_ext IN ('dcm', 'dicom', 'pdf')")
  }

  if (params.facility) {
    conds.push('LOWER(path_segments) LIKE ?')
    args.push(`%${params.facility.toLowerCase()}%`)
  }
  if (params.month) {
    conds.push('path_segments LIKE ?')
    args.push(`%${params.month}%`)
  }
  if (params.date) {
    conds.push('path_segments LIKE ?')
    args.push(`%${params.date}%`)
  }

  let sql = `SELECT * FROM drive_nodes WHERE ${conds.join(' AND ')} ORDER BY name ASC`
  if (params.limit && params.limit > 0) {
    sql += ` LIMIT ${Math.floor(params.limit)}`
    if (params.offset && params.offset > 0) {
      sql += ` OFFSET ${Math.floor(params.offset)}`
    }
  }
  return db.prepare(sql).all(...args) as DriveNodeRow[]
}
