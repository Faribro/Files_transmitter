import { NextRequest, NextResponse } from 'next/server'
import { streamClinicalFile } from '@/lib/serverFileResolver'

export const dynamic = 'force-dynamic'

/**
 * Same-origin Google Drive clinical file proxy.
 * Security: arbitrary external URL proxying (SSRF) is permanently disabled.
 * Resolves strictly by driveFileId, patient_id, or indexed Drive filename.
 */
async function handleProxyRequest(request: NextRequest) {
  const { searchParams } = request.nextUrl
  const driveFileId = searchParams.get('driveFileId') || searchParams.get('drive_file_id')
  const patientId = searchParams.get('patient_id') || searchParams.get('unique_id')
  const fileParam = searchParams.get('file') || searchParams.get('filename')
  const urlParam = searchParams.get('url')
  const typeParam = (searchParams.get('type') || searchParams.get('kind') || '').toLowerCase()

  if (urlParam && /^https?:\/\//i.test(decodeURIComponent(urlParam))) {
    return NextResponse.json(
      { error: 'Arbitrary external URL proxying is disabled. Use driveFileId, patient_id, or filename.' },
      { status: 400 }
    )
  }

  if (!driveFileId && !patientId && !fileParam) {
    return NextResponse.json(
      { error: 'Missing driveFileId, patient_id, or filename parameter' },
      { status: 400 }
    )
  }

  const inferredKind: 'dicom' | 'pdf' =
    typeParam === 'dcm' || typeParam === 'dicom' || (fileParam || '').toLowerCase().endsWith('.dcm')
      ? 'dicom'
      : 'pdf'

  return streamClinicalFile(request, inferredKind)
}

export async function GET(request: NextRequest) {
  return handleProxyRequest(request)
}

export async function HEAD(request: NextRequest) {
  return handleProxyRequest(request)
}
