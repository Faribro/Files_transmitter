import { NextRequest, NextResponse } from 'next/server'
import { getFileMetadata, streamDriveFile } from './driveClient'

export async function proxyDriveClinicalFile(
  request: NextRequest,
  kind: 'dicom' | 'pdf'
): Promise<Response> {
  const driveFileId = request.nextUrl.searchParams.get('driveFileId')?.trim()
  if (!driveFileId) {
    return NextResponse.json({ error: 'Missing driveFileId' }, { status: 400 })
  }
  const download = request.nextUrl.searchParams.get('download') === '1'
  const rangeHeader = request.headers.get('range')

  try {
    const meta = await getFileMetadata(driveFileId)
    if (!meta || meta.trashed) {
      return NextResponse.json({ error: 'Drive file not found' }, { status: 404 })
    }
    const upstream = await streamDriveFile(driveFileId, rangeHeader)
    if (!upstream.ok && upstream.status !== 206) {
      return NextResponse.json(
        { error: `Failed to stream Drive file (HTTP ${upstream.status})` },
        { status: upstream.status }
      )
    }

    const contentType = kind === 'pdf' ? 'application/pdf' : 'application/dicom'
    const safeName = meta.name.replace(/["\\\r\n]/g, '_')
    const headers = new Headers()
    headers.set('Content-Type', contentType)
    headers.set('Accept-Ranges', 'bytes')
    headers.set('Cache-Control', 'private, max-age=300')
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
    console.error('[driveStreamProxy]', err)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
