import { NextRequest, NextResponse } from 'next/server'
import { resolveBatchInventory, generateBatchLinelistCsv } from '@/lib/serverFileResolver'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = request.nextUrl
    const facility = searchParams.get('facility') || 'AKROSS'
    const month = searchParams.get('month') || undefined
    const date = searchParams.get('date') || undefined
    const suspectedOnly = searchParams.get('suspected_only') === 'true' || searchParams.get('suspected') === 'true'
    const fileTypesParam = searchParams.get('file_types') || 'all'
    const format = searchParams.get('format') || 'json'
    const limit = searchParams.get('limit') ? parseInt(searchParams.get('limit')!, 10) : undefined
    const offset = searchParams.get('offset') ? parseInt(searchParams.get('offset')!, 10) : undefined

    // 1. If format=csv requested, stream authoritative CSV linelist immediately
    if (format === 'csv') {
      const csv = generateBatchLinelistCsv({ facility, month, date, suspectedOnly })
      const filename = `${facility}_${month || 'all'}_${date || 'dates'}_linelist.csv`
      return new Response(csv, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="${filename}"`,
          'Alt-Svc': 'h3=":443"; ma=86400',
          'Access-Control-Allow-Origin': '*',
          'Cache-Control': 'private, max-age=60',
        },
      })
    }

    // 2. Parse file type filter
    const fileTypes: ('all' | 'dcm' | 'pdf')[] = fileTypesParam === 'dcm'
      ? ['dcm']
      : fileTypesParam === 'pdf'
        ? ['pdf']
        : ['all']

    // 3. Resolve manifest from indexed SQLite database
    const manifest = resolveBatchInventory({
      facility,
      month,
      date,
      suspectedOnly,
      fileTypes,
      limit,
      offset,
    })

    return NextResponse.json(manifest, {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Alt-Svc': 'h3=":443"; ma=86400',
        'Access-Control-Allow-Origin': '*',
        'Cache-Control': 'private, max-age=60',
      },
    })
  } catch (error: any) {
    console.error('Manifest generation error:', error)
    return NextResponse.json(
      { error: error.message || 'Internal error generating batch manifest' },
      { status: 500 }
    )
  }
}
