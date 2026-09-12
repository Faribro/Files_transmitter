import { NextRequest, NextResponse } from 'next/server'
import { Readable } from 'stream'
// @ts-ignore
import { ZipArchive } from 'archiver'
import { resolveBatchInventory, generateBatchLinelistCsv, safeAzureUrl } from '@/lib/serverFileResolver'

export const dynamic = 'force-dynamic'

const AZURE_SAS_TOKEN = 'si=PrisionSAS&spr=https&sv=2024-11-04&sr=c&sig=fVQkATH%2FBnnp3U1XncXpuFcs9RyBmDRhyPfCGYiwCx4%3D'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = request.nextUrl
    const facility = searchParams.get('facility') || 'AKROSS'
    const month = searchParams.get('month') || undefined
    const date = searchParams.get('date') || undefined
    const suspectedOnly = searchParams.get('suspected_only') === 'true' || searchParams.get('suspected') === 'true'
    const fileTypesParam = searchParams.get('file_types') || 'all'
    const includeLinelist = searchParams.get('include_linelist') !== 'false'
    const limit = searchParams.get('limit') ? parseInt(searchParams.get('limit')!, 10) : undefined

    const fileTypes: ('all' | 'dcm' | 'pdf')[] = fileTypesParam === 'dcm'
      ? ['dcm']
      : fileTypesParam === 'pdf'
        ? ['pdf']
        : ['all']

    // 1. Resolve authoritative file inventory
    const manifest = resolveBatchInventory({
      facility,
      month,
      date,
      suspectedOnly,
      fileTypes,
      limit,
    })

    if (manifest.files.length === 0) {
      return NextResponse.json(
        { error: 'No matching files found for the requested criteria' },
        { status: 404 }
      )
    }

    // 2. Initialize zero-compression (STORE Level 0) streaming ZIP
    // Level 0 is essential: DCM and PDF are already compressed; Level 0 achieves full wire speed without CPU lag
    const zip = new ZipArchive({ store: true })
    const webStream = Readable.toWeb(zip)

    // 3. Append CSV Linelist index if requested
    if (includeLinelist) {
      try {
        const csvContent = generateBatchLinelistCsv({ facility, month, date, suspectedOnly })
        zip.append(csvContent, { name: `${manifest.scope_id}_linelist.csv` })
      } catch (err) {
        console.warn('Failed to embed linelist CSV in batch zip:', err)
      }
    }

    // 4. Background streaming pipeline fetching blobs from Azure with controlled concurrency
    ;(async () => {
      try {
        const CONCURRENCY = 6
        const queue = [...manifest.files]

        const worker = async () => {
          while (queue.length > 0) {
            const file = queue.shift()
            if (!file) break

            try {
              const safeUrl = safeAzureUrl(file.azure_blob_url)
              const authUrl = safeUrl.includes('?') ? safeUrl : `${safeUrl}?${AZURE_SAS_TOKEN}`

              const controller = new AbortController()
              const timeout = setTimeout(() => controller.abort(), 15000)

              const res = await fetch(authUrl, {
                signal: controller.signal,
                cache: 'no-store',
              })
              clearTimeout(timeout)

              if (res.ok && res.body) {
                // @ts-ignore
                const nodeStream = Readable.fromWeb(res.body)
                zip.append(nodeStream, { name: file.relative_path })
              }
            } catch (fileErr) {
              console.warn(`Skipping missing blob ${file.id}:`, fileErr)
            }
          }
        }

        const workers = Array.from({ length: CONCURRENCY }, () => worker())
        await Promise.all(workers)

        await zip.finalize()
      } catch (pipelineErr) {
        console.error('Error in streaming zip pipeline:', pipelineErr)
        try {
          zip.destroy(pipelineErr instanceof Error ? pipelineErr : undefined)
        } catch { }
      }
    })()

    const filename = `${manifest.scope_id}_archive.zip`

    return new Response(webStream as any, {
      status: 200,
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Alt-Svc': 'h3=":443"; ma=86400',
        'Transfer-Encoding': 'chunked',
        'Cache-Control': 'no-cache, no-store',
      },
    })
  } catch (error: any) {
    console.error('Batch download route error:', error)
    return NextResponse.json(
      { error: error.message || 'Internal error processing batch download' },
      { status: 500 }
    )
  }
}
