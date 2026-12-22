import { NextRequest, NextResponse } from 'next/server'
import { syncDriveIndex } from '@/lib/driveIndex'

export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest) {
  try {
    const full = request.nextUrl.searchParams.get('full') === 'true'
    const result = await syncDriveIndex({ full })
    return NextResponse.json(result, {
      headers: { 'Cache-Control': 'no-store' },
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Drive sync failed'
    console.error('[api/v1/drive/sync]', err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
