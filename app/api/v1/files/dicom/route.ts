import { NextRequest } from 'next/server'
import { streamClinicalFile } from '@/lib/serverFileResolver'

export async function GET(request: NextRequest) {
  return streamClinicalFile(request, 'dicom')
}

export async function HEAD(request: NextRequest) {
  return streamClinicalFile(request, 'dicom')
}
