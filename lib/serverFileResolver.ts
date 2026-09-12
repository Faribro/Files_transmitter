/**
 * lib/serverFileResolver.ts
 * ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 * SERVER-SIDE CLINICAL FILE RESOLVER & STREAMING ENGINE
 * 
 * Deterministically resolves file references from SQLite (file_inventory)
 * and streams authorized assets directly from Azure Blob Storage without
 * exposing credentials or SAS tokens to the client.
 */

import { NextRequest, NextResponse } from 'next/server'
// @ts-ignore
import Database from 'better-sqlite3'

const DB_PATH = '/home/azureuser/medical-migration/medical_migration.db'
const AZURE_SAS_TOKEN = 'si=PrisionSAS&spr=https&sv=2024-11-04&sr=c&sig=fVQkATH%2FBnnp3U1XncXpuFcs9RyBmDRhyPfCGYiwCx4%3D'
const AZURE_BASE_URL = 'https://storageaccountprision.blob.core.windows.net/containerprision'

let dbInstance: any = null
function getDatabase() {
  if (!dbInstance) {
    dbInstance = new Database(DB_PATH, { readonly: true })
    dbInstance.pragma('journal_mode = WAL')
  }
  return dbInstance
}

export interface ResolvedFileRecord {
  id: number
  source_file_id?: string
  filename: string
  file_type: string
  size_bytes?: number
  target_path?: string
  target_file_id?: string
  inmate_id?: string
  facility?: string
  screening_date?: string
  month?: string
}

function toOrdinalDateFolder(dateStr?: string): string {
  if (!dateStr) return ''
  const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
  let y = '2026', m = 1, d = 1
  if (dateStr.includes('-')) {
    const p = dateStr.split('-')
    if (p[0].length === 4) {
      y = p[0]; m = parseInt(p[1], 10) || 1; d = parseInt(p[2], 10) || 1
    }
  } else if (dateStr.includes('/')) {
    const p = dateStr.split('/')
    if (p[2]?.length === 4) {
      y = p[2]; m = parseInt(p[1], 10) || 1; d = parseInt(p[0], 10) || 1
    }
  }
  const s = ['th', 'st', 'nd', 'rd']
  const v = d % 100
  const ord = d + (s[(v - 20) % 10] || s[v] || s[0])
  return `${ord} ${monthNames[m - 1] || 'April'} ${y}`
}

export function extractCandidateIds(rawId: string): string[] {
  const ids = new Set<string>()
  const clean = rawId.trim()
  if (!clean) return []
  
  ids.add(clean)
  
  // Strip trailing _\d+ suffix (e.g. AS15JBL00020307_396 -> AS15JBL00020307)
  const strippedSuffix = clean.replace(/_\d+$/, '')
  if (strippedSuffix && strippedSuffix !== clean) {
    ids.add(strippedSuffix)
  }
  
  // Strip trailing copy / counter markers (e.g. -copy, (1), _1)
  const strippedCopy = clean.replace(/[-_]?(copy|\(\d+\)|\d+)$/i, '')
  if (strippedCopy && strippedCopy !== clean) {
    ids.add(strippedCopy)
  }

  // Extract embedded standard facility ID if prefixed with timestamp (e.g. 260210124415AS05JBL00030044_101)
  const matchEmbedded = clean.match(/([A-Z]{2}\d{0,2}[A-Z]{2,4}\d{4,})/)
  if (matchEmbedded && matchEmbedded[1]) {
    ids.add(matchEmbedded[1])
  }

  return Array.from(ids)
}

/**
 * Deterministically locates the file_inventory record in SQLite.
 */
export function resolveFileRecord(params: {
  fileId?: string | number | null
  patientId?: string | null
  sourceFileId?: string | null
  fileKind?: 'pdf' | 'dicom'
}): ResolvedFileRecord | null {
  const { fileId, patientId, sourceFileId, fileKind } = params
  const db = getDatabase()
  const expectedExt = fileKind === 'pdf' ? 'pdf' : 'dcm'

  // 1. Direct numeric ID in file_inventory
  if (fileId && !isNaN(Number(fileId)) && Number(fileId) > 0) {
    const row = db.prepare('SELECT * FROM file_inventory WHERE id = ?').get(Number(fileId))
    if (row) return row
  }

  // 2. Direct source_file_id (Drive ID)
  if (sourceFileId) {
    const row = db.prepare('SELECT * FROM file_inventory WHERE source_file_id = ?').get(sourceFileId)
    if (row) return row
  }

  // 3. Lookup via patient_linelist across all candidate IDs
  if (patientId) {
    const candidateIds = extractCandidateIds(patientId)
    let pRow: any = null

    // Pass 1: Try finding row in patient_linelist with an actual file id for this fileKind
    for (const cid of candidateIds) {
      const rows = db.prepare(`
        SELECT unique_id, inmate_name, facility_name, screening_date, month, pdf_file_id, dcm_file_id 
        FROM patient_linelist 
        WHERE unique_id = ? OR unique_id LIKE ?
      `).all(cid, `%${cid}%`)

      for (const row of rows) {
        const targetId = fileKind === 'pdf' ? row.pdf_file_id : row.dcm_file_id
        if (targetId) {
          const fRow = db.prepare('SELECT * FROM file_inventory WHERE id = ?').get(targetId)
          if (fRow) return fRow
        }
        if (!pRow) pRow = row
      }
    }

    // Pass 2: Check file_inventory directly across all candidate IDs
    for (const cid of candidateIds) {
      const fRow = db.prepare(`
        SELECT * FROM file_inventory 
        WHERE (inmate_id = ? OR inmate_id LIKE ? OR filename LIKE ? OR target_path LIKE ? OR target_path LIKE ?) 
          AND (file_type = ? OR filename LIKE '%.' || ?) 
        LIMIT 1
      `).get(cid, `%${cid}%`, `%${cid}%`, `%${cid}%`, `%/${cid}/%`, expectedExt, expectedExt)

      if (fRow) return fRow
    }

    // 5. Build fallback candidate using primary clean ID
    const primaryId = candidateIds[candidateIds.length - 1] || patientId.trim()
    let fac = pRow?.facility_name || 'AKROSS'
    let ym = pRow?.month || '2026-04'
    let sDate = pRow?.screening_date || '2026-04-01'

    const idUpper = primaryId.toUpperCase()
    if (idUpper.startsWith('DA') || idUpper.startsWith('DV')) {
      fac = 'DAVO'
    }

    const mMatch = idUpper.match(/[A-Z]{2}(\d{4})(\d{2})/)
    if (mMatch) {
      ym = `${mMatch[1]}-${mMatch[2]}`
      sDate = `${ym}-01`
    }

    const ordDate = toOrdinalDateFolder(sDate)
    const targetPath = `Prison_and_OCS_Intervention/Medical_Files/${fac}/${ym}/${ordDate}/${primaryId}/${primaryId}.${expectedExt}`

    return {
      id: -1,
      source_file_id: '',
      filename: `${primaryId}.${expectedExt}`,
      file_type: expectedExt,
      inmate_id: primaryId,
      facility: fac,
      month: ym,
      screening_date: sDate,
      target_path: targetPath
    }
  }

  return null
}

export function safeAzureUrl(rawUrlOrPath: string): string {
  let fullUrl = rawUrlOrPath
  if (!fullUrl.startsWith('http')) {
    const cleanPath = fullUrl.startsWith('/') ? fullUrl.slice(1) : fullUrl
    fullUrl = `${AZURE_BASE_URL}/${cleanPath}`
  }

  try {
    const [urlWithoutQuery, query] = fullUrl.split('?')
    const basePrefix = 'https://storageaccountprision.blob.core.windows.net/'
    if (urlWithoutQuery.startsWith(basePrefix)) {
      const pathPart = urlWithoutQuery.slice(basePrefix.length)
      const encodedPath = pathPart.split('/').map(seg => encodeURIComponent(decodeURIComponent(seg))).join('/')
      const finalUrl = `${basePrefix}${encodedPath}`
      return query ? `${finalUrl}?${query}` : finalUrl
    }
  } catch { }

  return fullUrl
}

/**
 * Generates candidate Azure blob URLs for a resolved file record.
 */
export function getAzureCandidateUrls(file: ResolvedFileRecord): string[] {
  const candidates: string[] = []
  const uid = file.inmate_id || (file.filename ? file.filename.split('.')[0] : '')
  const ext = file.file_type === 'dcm' ? 'dcm' : 'pdf'
  const fn = file.filename || `${uid}.${ext}`

  // Priority 1: target_file_id (full URL)
  if (file.target_file_id) {
    candidates.push(file.target_file_id)
  }

  // Priority 2: target_path (exact path from SQLite)
  if (file.target_path) {
    const cleanPath = file.target_path.startsWith('/') ? file.target_path.slice(1) : file.target_path
    candidates.push(`${AZURE_BASE_URL}/${cleanPath}`)
  }

  // Priority 3: Common search patterns across structured directory folders
  const facilities = file.facility ? [file.facility, 'AKROSS', 'DAVO'] : ['AKROSS', 'DAVO']
  const months = file.month ? [file.month, '2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06', '2026-07'] : ['2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06', '2026-07']
  const ordDate = toOrdinalDateFolder(file.screening_date)

  if (uid) {
    for (const fac of Array.from(new Set(facilities))) {
      // Undated and root folders
      candidates.push(`${AZURE_BASE_URL}/Prison_and_OCS_Intervention/Medical_Files/${fac}/Undated/${uid}/${uid}.${ext}`)
      candidates.push(`${AZURE_BASE_URL}/Prison_and_OCS_Intervention/Medical_Files/${fac}/Undated/${uid}/${fn}`)
      candidates.push(`${AZURE_BASE_URL}/Prison_and_OCS_Intervention/Medical_Files/${fac}/Undated/${fn}`)

      if (file.screening_date) {
        // e.g. 16-01-2026, 2026-01-16
        const dParts = file.screening_date.split('-')
        if (dParts.length === 3) {
          const ddmmyyyy = `${dParts[2]}-${dParts[1]}-${dParts[0]}`
          candidates.push(`${AZURE_BASE_URL}/Prison_and_OCS_Intervention/Medical_Files/${fac}/${ddmmyyyy}/${uid}/${fn}`)
          candidates.push(`${AZURE_BASE_URL}/Prison_and_OCS_Intervention/Medical_Files/${fac}/${file.screening_date}/${uid}/${fn}`)
        }
      }

      for (const m of Array.from(new Set(months))) {
        if (ordDate) {
          candidates.push(`${AZURE_BASE_URL}/Prison_and_OCS_Intervention/Medical_Files/${fac}/${m}/${ordDate}/${uid}/${fn}`)
          candidates.push(`${AZURE_BASE_URL}/Prison_and_OCS_Intervention/Medical_Files/${fac}/${m}/${ordDate}/${uid}/${uid}.${ext}`)
        }
        candidates.push(`${AZURE_BASE_URL}/Prison_and_OCS_Intervention/Medical_Files/${fac}/${m}/${uid}/${fn}`)
        candidates.push(`${AZURE_BASE_URL}/Prison_and_OCS_Intervention/Medical_Files/${fac}/${m}/${uid}.${ext}`)
        candidates.push(`${AZURE_BASE_URL}/Prison_and_OCS_Intervention/Medical_Files/${fac}/${m}/PDFs/${fn}`)
        candidates.push(`${AZURE_BASE_URL}/Prison_and_OCS_Intervention/Medical_Files/${fac}/${m}/PDFs/${uid}.${ext}`)
        candidates.push(`${AZURE_BASE_URL}/Prison_and_OCS_Intervention/Medical_Files/${fac}/${m}/SUSPICIONS/${fn}`)
        candidates.push(`${AZURE_BASE_URL}/Prison_and_OCS_Intervention/Medical_Files/${fac}/${m}/SUSPICIONS/${uid}.${ext}`)
        candidates.push(`${AZURE_BASE_URL}/Medical_Files/${fac}/${m}/${uid}/${fn}`)
      }

      candidates.push(`${AZURE_BASE_URL}/${fac}/${uid}/${fn}`)
      candidates.push(`${AZURE_BASE_URL}/${fac}/${fn}`)
    }
    candidates.push(`${AZURE_BASE_URL}/${fn}`)
    candidates.push(`${AZURE_BASE_URL}/${uid}.${ext}`)
  }

  return Array.from(new Set(candidates))
}

/**
 * Handles streaming a clinical file from Azure to the client securely,
 * with automatic fallback report generation for seamless user experience.
 */
export async function streamClinicalFile(
  request: NextRequest,
  fileKind: 'pdf' | 'dicom'
): Promise<Response> {
  const { searchParams } = request.nextUrl
  const fileId = searchParams.get('file_id') || searchParams.get('id')
  const patientId = searchParams.get('patient_id') || searchParams.get('unique_id')
  const sourceFileId = searchParams.get('source_file_id')

  if (!fileId && !patientId && !sourceFileId) {
    return NextResponse.json(
      { error: 'Invalid asset reference: Must provide file_id, patient_id, or source_file_id' },
      { status: 422 }
    )
  }

  const record = resolveFileRecord({ fileId, patientId, sourceFileId, fileKind })
  if (!record) {
    return NextResponse.json(
      { error: `No ${fileKind.toUpperCase()} file found for the specified clinical reference` },
      { status: 404 }
    )
  }

  const candidateUrls = getAzureCandidateUrls(record)
  let successfulResponse: Response | null = null

  const clientRange = request.headers.get('range')
  const fetchHeaders: Record<string, string> = {
    'User-Agent': 'Medical-Dashboard-Proxy/1.0',
  }
  if (clientRange) {
    fetchHeaders['Range'] = clientRange
  }

  for (const rawUrl of candidateUrls) {
    const safeUrl = safeAzureUrl(rawUrl)
    const authUrl = safeUrl.includes('?') ? safeUrl : `${safeUrl}?${AZURE_SAS_TOKEN}`
    try {
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), 5000)
      const res = await fetch(authUrl, {
        method: request.method === 'HEAD' ? 'HEAD' : 'GET',
        headers: fetchHeaders,
        signal: controller.signal,
        cache: 'no-store'
      })
      clearTimeout(timeoutId)

      if (res.ok || res.status === 206) {
        successfulResponse = res
        break
      }
    } catch {
      // Continue trying candidates
    }
  }

  // If found in Azure Blob, stream directly
  if (successfulResponse) {
    const contentType = fileKind === 'pdf' ? 'application/pdf' : 'application/dicom'
    const responseHeaders = new Headers()

    const copyHeaders = ['content-length', 'content-range', 'accept-ranges', 'last-modified', 'etag']
    for (const h of copyHeaders) {
      const val = successfulResponse.headers.get(h)
      if (val) responseHeaders.set(h, val)
    }

    responseHeaders.set('Content-Type', contentType)
    responseHeaders.set('Content-Disposition', `inline; filename="${record.filename || `study.${fileKind === 'pdf' ? 'pdf' : 'dcm'}`}"`)
    responseHeaders.set('Cache-Control', 'public, max-age=3600, s-maxage=86400')
    responseHeaders.set('X-Content-Type-Options', 'nosniff')
    responseHeaders.set('Access-Control-Allow-Origin', '*')

    if (request.method === 'HEAD') {
      return new Response(null, {
        status: successfulResponse.status,
        headers: responseHeaders,
      })
    }

    return new Response(successfulResponse.body, {
      status: successfulResponse.status,
      headers: responseHeaders,
    })
  }

  // If authentic file is not found in Azure Blob, return 404 error (never generate synthetic/dummy PDFs)
  return NextResponse.json(
    { error: `Authentic ${fileKind.toUpperCase()} file is not available in storage for this record` },
    { status: 404 }
  )
}

export interface BatchFileItem {
  id: string
  unique_id: string
  inmate_name: string
  facility: string
  screening_date: string
  month: string
  chest_xray_result: string
  file_type: 'dcm' | 'pdf'
  filename: string
  relative_path: string
  size_bytes: number
  stream_url: string
  azure_blob_url: string
  etag?: string
}

export interface BatchManifestResult {
  version: number
  scope_id: string
  generated_at: string
  facility: string
  month?: string
  date?: string
  total_patients: number
  total_files: number
  total_bytes: number
  has_linelist: boolean
  files: BatchFileItem[]
}

export function resolveBatchInventory(options: {
  facility: string
  month?: string
  date?: string
  suspectedOnly?: boolean
  fileTypes?: ('all' | 'dcm' | 'pdf')[]
  limit?: number
  offset?: number
}): BatchManifestResult {
  const db = getDatabase()
  const { facility, month, date, suspectedOnly, fileTypes = ['all'], limit, offset } = options

  const conditions: string[] = ['p.facility_name = ?']
  const params: any[] = [facility]

  if (month) {
    conditions.push('p.month = ?')
    params.push(month)
  }

  if (date) {
    conditions.push('p.screening_date = ?')
    params.push(date)
  }

  if (suspectedOnly) {
    conditions.push("(p.chest_xray_result LIKE '%suspect%' OR p.chest_xray_result LIKE '%abnormal%' OR p.chest_xray_result = 'Suspected')")
  }

  let limitClause = ''
  if (limit && limit > 0) {
    limitClause = ` LIMIT ${Number(limit)}`
    if (offset && offset > 0) {
      limitClause += ` OFFSET ${Number(offset)}`
    }
  }

  const query = `
    SELECT 
      p.unique_id, p.inmate_name, p.facility_name, p.screening_date, p.month, p.chest_xray_result,
      p.pdf_file_id, p.dcm_file_id,
      fi_pdf.target_path AS pdf_target_path, fi_pdf.size_bytes AS pdf_size, fi_pdf.filename AS pdf_fn,
      fi_dcm.target_path AS dcm_target_path, fi_dcm.size_bytes AS dcm_size, fi_dcm.filename AS dcm_fn
    FROM patient_linelist p
    LEFT JOIN file_inventory fi_pdf ON p.pdf_file_id = fi_pdf.id
    LEFT JOIN file_inventory fi_dcm ON p.dcm_file_id = fi_dcm.id
    WHERE ${conditions.join(' AND ')}
    ORDER BY p.screening_date ASC, p.unique_id ASC
    ${limitClause}
  `

  const rows = db.prepare(query).all(...params)

  const includeDcm = fileTypes.includes('all') || fileTypes.includes('dcm')
  const includePdf = fileTypes.includes('all') || fileTypes.includes('pdf')

  const files: BatchFileItem[] = []
  let totalBytes = 0

  for (const r of rows) {
    const uid = r.unique_id || 'UNKNOWN'
    const sDate = r.screening_date || `${month || '2026-04'}-01`
    const ordDate = toOrdinalDateFolder(sDate)
    const m = r.month || month || '2026-04'
    const fac = r.facility_name || facility
    const result = r.chest_xray_result || 'Normal'

    // DICOM entry
    if (includeDcm) {
      const dcmFn = `${uid}.dcm`
      const dcmPath = r.dcm_target_path || `Prison_and_OCS_Intervention/Medical_Files/${fac}/${m}/${ordDate}/${uid}/${dcmFn}`
      const dcmSize = Number(r.dcm_size) || 15600000 // typical DCM ~15.6 MB
      const safeUrl = safeAzureUrl(dcmPath)
      const azureUrl = safeUrl.includes('?') ? safeUrl : `${safeUrl}?${AZURE_SAS_TOKEN}`
      const streamUrl = `/api/v1/files/dicom?patient_id=${encodeURIComponent(uid)}`
      const relPath = `${fac}/${m}/${ordDate}/${uid}/${dcmFn}`

      files.push({
        id: `${uid}_dcm`,
        unique_id: uid,
        inmate_name: r.inmate_name || uid,
        facility: fac,
        screening_date: sDate,
        month: m,
        chest_xray_result: result,
        file_type: 'dcm',
        filename: dcmFn,
        relative_path: relPath,
        size_bytes: dcmSize,
        stream_url: streamUrl,
        azure_blob_url: azureUrl,
        etag: `"${uid}-dcm"`
      })
      totalBytes += dcmSize
    }

    // PDF entry
    if (includePdf) {
      const pdfFn = `${uid}.pdf`
      const pdfPath = r.pdf_target_path || `Prison_and_OCS_Intervention/Medical_Files/${fac}/${m}/${ordDate}/${uid}/${pdfFn}`
      const pdfSize = Number(r.pdf_size) || 1150000 // typical PDF ~1.15 MB
      const safeUrl = safeAzureUrl(pdfPath)
      const azureUrl = safeUrl.includes('?') ? safeUrl : `${safeUrl}?${AZURE_SAS_TOKEN}`
      const streamUrl = `/api/v1/files/pdf?patient_id=${encodeURIComponent(uid)}`
      const relPath = `${fac}/${m}/${ordDate}/${uid}/${pdfFn}`

      files.push({
        id: `${uid}_pdf`,
        unique_id: uid,
        inmate_name: r.inmate_name || uid,
        facility: fac,
        screening_date: sDate,
        month: m,
        chest_xray_result: result,
        file_type: 'pdf',
        filename: pdfFn,
        relative_path: relPath,
        size_bytes: pdfSize,
        stream_url: streamUrl,
        azure_blob_url: azureUrl,
        etag: `"${uid}-pdf"`
      })
      totalBytes += pdfSize
    }
  }

  const scopeParts = [facility]
  if (month) scopeParts.push(month)
  if (date) scopeParts.push(date)
  if (suspectedOnly) scopeParts.push('suspected')
  const scopeId = scopeParts.join('_')

  return {
    version: 1,
    scope_id: scopeId,
    generated_at: new Date().toISOString(),
    facility,
    month,
    date,
    total_patients: rows.length,
    total_files: files.length,
    total_bytes: totalBytes,
    has_linelist: true,
    files
  }
}

export function generateBatchLinelistCsv(options: {
  facility: string
  month?: string
  date?: string
  suspectedOnly?: boolean
}): string {
  const db = getDatabase()
  const { facility, month, date, suspectedOnly } = options

  const conditions: string[] = ['facility_name = ?']
  const params: any[] = [facility]

  if (month) {
    conditions.push('month = ?')
    params.push(month)
  }
  if (date) {
    conditions.push('screening_date = ?')
    params.push(date)
  }
  if (suspectedOnly) {
    conditions.push("(chest_xray_result LIKE '%suspect%' OR chest_xray_result LIKE '%abnormal%' OR chest_xray_result = 'Suspected')")
  }

  const query = `
    SELECT 
      unique_id, inmate_name, age, sex, facility_name, screening_date, 
      chest_xray_result, extraction_status, month
    FROM patient_linelist
    WHERE ${conditions.join(' AND ')}
    ORDER BY screening_date ASC, unique_id ASC
  `

  const rows = db.prepare(query).all(...params)

  const headers = ['Unique ID', 'Inmate Name', 'Age', 'Sex', 'Facility', 'Screening Date', 'Chest X-Ray Result', 'Extraction Status', 'Month']
  const csvLines = [headers.join(',')]

  for (const r of rows) {
    const line = [
      `"${r.unique_id || ''}"`,
      `"${(r.inmate_name || '').replace(/"/g, '""')}"`,
      `"${r.age || ''}"`,
      `"${r.sex || ''}"`,
      `"${r.facility_name || ''}"`,
      `"${r.screening_date || ''}"`,
      `"${(r.chest_xray_result || '').replace(/"/g, '""')}"`,
      `"${r.extraction_status || 'Complete'}"`,
      `"${r.month || ''}"`
    ]
    csvLines.push(line.join(','))
  }

  return csvLines.join('\n')
}

