import { NextRequest, NextResponse } from 'next/server'
import { getDriveTreeView } from '@/lib/driveIndex'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = request.nextUrl
    const folderId = searchParams.get('folderId')
    const includeQuarantine = searchParams.get('includeQuarantine') === 'true'
    const data = await getDriveTreeView({ folderId, includeQuarantine })
    return NextResponse.json(data, {
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
      },
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load Drive tree'
    console.error('[api/v1/drive/tree]', err)
    return NextResponse.json({ configured: false, error: message }, { status: 500 })
  }
}
