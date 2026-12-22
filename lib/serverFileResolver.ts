/**
 * lib/serverFileResolver.ts
 * -----------------------------------------------------------------------------
 * 100% GOOGLE DRIVE-ONLY CLINICAL FILE RESOLVER & STREAMING ENGINE
 *
 * Legacy Azure Blob Storage has been permanently decommissioned.
 * All file lookups, streams, manifests, and batch inventories resolve
 * directly from Google Drive API v3 via lib/driveIndex.ts + lib/driveClient.ts.
 * Optional read-only medical_migration.db enriches CSV metadata if mounted.
 */

import { NextRequest, NextResponse } from 'next/server'
import { getMedicalDb } from '@/lib/db'
import { streamDriveFile } from '@/lib/driveClient'
import { listIndexedDriveFiles, resolveDriveFileNode } from '@/lib/driveIndex'

export interface ResolvedBatchFile {
  id: string
  drive_file_id: string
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
}

export interface BatchInventoryManifest {
  scope_id: string
  facility: string
  month?: string
  date?: string
  total_files: number
  total_bytes: number
  files: ResolvedBatchFile[]
}

export async function streamClinicalFile(
  request: NextRequest,
  kind: 'dicom' | 'pdf'
): Promise<Response> {
  const { searchParams } = request.nextUrl
  const driveFileId = searchParams.get('driveFileId') || searchParams.get('drive_file_id')
  const patientId = searchParams.get('patient_id') || searchParams.get('unique_id')
  const filename = searchParams.get('filename') || searchParams.get('file')
  const download = searchParams.get('download') === '1'
  const rangeHeader = request.headers.get('range')

  try {
    const node = await resolveDriveFileNode({
      driveFileId,
      patientId,
      filename,
      kind,
    })

    if (!node) {
      if (request.method === 'HEAD') {
        return new NextResponse(null, {
          status: 404,
          headers: { 'X-File-Available': 'false' },
        })
      }
      return NextResponse.json(
        { available: false, error: `Requested ${kind} file not found in Google Drive` },
        { status: 404, headers: { 'X-File-Available': 'false' } }
      )
    }

    const upstream = await streamDriveFile(node.id, rangeHeader)
    if (!upstream.ok && upstream.status !== 206) {
      return NextResponse.json(
        { error: `Google Drive stream failed (HTTP ${upstream.status})` },
        { status: upstream.status }
      )
    }

    const contentType = kind === 'pdf' ? 'application/pdf' : 'application/dicom'
    const safeName = node.name.replace(/["\\\r\n]/g, '_')
    const headers = new Headers()
    headers.set('Content-Type', contentType)
    headers.set('Accept-Ranges', 'bytes')
    headers.set('Cache-Control', 'private, max-age=300')
    headers.set('X-File-Available', 'true')
    headers.set(
      'Content-Disposition',
      `${download ? 'attachment' : 'inline'}; filename="${safeName}"`
    )
    const contentLength = upstream.headers.get('content-length')
    if (contentLength) headers.set('Content-Length', contentLength)
    const contentRange = upstream.headers.get('content-range')
    if (contentRange) headers.set('Content-Range', contentRange)

    return new Response(request.method === 'HEAD' ? null : upstream.body, {
      status: upstream.status,
      headers,
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Drive streaming error'
    console.error('[serverFileResolver]', err)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

export function resolveBatchInventory(options: {
  facility?: string
  month?: string
  date?: string
  suspectedOnly?: boolean
  fileTypes?: ('all' | 'dcm' | 'pdf')[]
  limit?: number
  offset?: number
}): BatchInventoryManifest {
  const facility = options.facility || ''
  const nodes = listIndexedDriveFiles({
    facility: facility || undefined,
    month: options.month,
    date: options.date,
    fileTypes: options.fileTypes,
    limit: options.limit,
    offset: options.offset,
  })

  let totalBytes = 0
  const files: ResolvedBatchFile[] = nodes.map((n) => {
    const isPdf = n.file_ext === 'pdf'
    const segs = JSON.parse(n.path_segments || '[]') as string[]
    const relPath = segs.length > 1 ? segs.slice(1).join('/') : n.name
    const baseUid = n.name.replace(/\.(pdf|dcm|dicom)$/i, '')
    totalBytes += n.size_bytes
    return {
      id: n.id,
      drive_file_id: n.id,
      unique_id: baseUid,
      inmate_name: baseUid,
      facility: facility || segs[1] || '',
      screening_date: options.date || '',
      month: options.month || '',
      chest_xray_result: '',
      file_type: isPdf ? 'pdf' : 'dcm',
      filename: n.name,
      relative_path: relPath,
      size_bytes: n.size_bytes,
      stream_url: `/api/v1/files/${isPdf ? 'pdf' : 'dicom'}?driveFileId=${encodeURIComponent(n.id)}`,
    }
  })

  const scopeParts = [facility || 'ALL', options.month || 'all', options.date || 'dates']
  return {
    scope_id: scopeParts.join('_').replace(/[^a-zA-Z0-9_-]/g, '_'),
    facility: facility || 'ALL',
    month: options.month,
    date: options.date,
    total_files: files.length,
    total_bytes: totalBytes,
    files,
  }
}

export function generateBatchLinelistCsv(options: {
  facility?: string
  month?: string
  date?: string
  suspectedOnly?: boolean
}): string {
  const db = getMedicalDb()
  const headers = [
    'Unique ID',
    'Inmate Name',
    'Age',
    'Sex',
    'Facility',
    'Screening Date',
    'Chest X-Ray Result',
    'Month',
  ]
  const csvLines = [headers.join(',')]

  if (db) {
    const conds: string[] = []
    const params: unknown[] = []
    if (options.facility) {
      conds.push('facility_name = ?')
      params.push(options.facility)
    }
    if (options.month) {
      conds.push('month = ?')
      params.push(options.month)
    }
    if (options.date) {
      conds.push('screening_date = ?')
      params.push(options.date)
    }
    if (options.suspectedOnly) {
      conds.push(
        "(chest_xray_result LIKE '%suspect%' OR chest_xray_result LIKE '%abnormal%' OR chest_xray_result = 'Suspected')"
      )
    }
    const whereClause = conds.length > 0 ? `WHERE ${conds.join(' AND ')}` : ''
    const rows = db
      .prepare(
        `SELECT unique_id, inmate_name, age, sex, facility_name, screening_date, chest_xray_result, month
         FROM patient_linelist ${whereClause}
         ORDER BY screening_date ASC, unique_id ASC`
      )
      .all(...params) as Array<Record<string, unknown>>

    for (const r of rows) {
      csvLines.push(
        [
          `"${String(r.unique_id || '')}"`,
          `"${String(r.inmate_name || '').replace(/"/g, '""')}"`,
          `"${String(r.age || '')}"`,
          `"${String(r.sex || '')}"`,
          `"${String(r.facility_name || '')}"`,
          `"${String(r.screening_date || '')}"`,
          `"${String(r.chest_xray_result || '').replace(/"/g, '""')}"`,
          `"${String(r.month || '')}"`,
        ].join(',')
      )
    }
    return csvLines.join('\n')
  }

  // Drive-only fallback CSV when optional legacy SQLite metadata DB is not mounted
  const manifest = resolveBatchInventory(options)
  for (const f of manifest.files) {
    csvLines.push(
      [
        `"${f.unique_id}"`,
        `"${f.inmate_name.replace(/"/g, '""')}"`,
        '""',
        '""',
        `"${f.facility}"`,
        `"${f.screening_date}"`,
        '""',
        `"${f.month}"`,
      ].join(',')
    )
  }
  return csvLines.join('\n')
}
