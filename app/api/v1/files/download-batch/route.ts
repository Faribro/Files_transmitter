import { NextRequest, NextResponse } from 'next/server'
import { Readable } from 'stream'
import { ZipArchive } from 'archiver'
import { streamDriveFile } from '@/lib/driveClient'
import { listDriveFolderFilesRecursive } from '@/lib/driveIndex'
import { generateBatchLinelistCsv, resolveBatchInventory } from '@/lib/serverFileResolver'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = request.nextUrl
    const driveFolderId = searchParams.get('folderId')?.trim()
    const includeLinelist = searchParams.get('include_linelist') !== 'false'

    let archiveFiles: Array<{ id: string; relativePath: string }> = []
    let scopeId = 'drive_archive'

    if (driveFolderId) {
      const files = await listDriveFolderFilesRecursive(driveFolderId)
      archiveFiles = files.map((f) => ({ id: f.id, relativePath: f.relativePath }))
      scopeId = driveFolderId.replace(/[^a-zA-Z0-9_-]/g, '_')
    } else {
      const facility = searchParams.get('facility') || undefined
      const month = searchParams.get('month') || undefined
      const date = searchParams.get('date') || undefined
      const suspectedOnly =
        searchParams.get('suspected_only') === 'true' || searchParams.get('suspected') === 'true'
      const fileTypesParam = searchParams.get('file_types') || 'all'
      const limit = searchParams.get('limit') ? parseInt(searchParams.get('limit')!, 10) : undefined
      const fileTypes: ('all' | 'dcm' | 'pdf')[] =
        fileTypesParam === 'dcm' ? ['dcm'] : fileTypesParam === 'pdf' ? ['pdf'] : ['all']

      const manifest = resolveBatchInventory({
        facility,
        month,
        date,
        suspectedOnly,
        fileTypes,
        limit,
      })
      archiveFiles = manifest.files.map((f) => ({
        id: f.drive_file_id,
        relativePath: f.relative_path,
      }))
      scopeId = manifest.scope_id
    }

    if (archiveFiles.length === 0) {
      return NextResponse.json(
        { error: 'No matching files found in Google Drive for the requested criteria' },
        { status: 404 }
      )
    }

    // STORE (Level 0) streaming ZIP — DCM and PDF are already compressed
    const zip = new ZipArchive({ store: true })
    const webStream = Readable.toWeb(zip)

    if (includeLinelist && !driveFolderId) {
      try {
        const csvContent = generateBatchLinelistCsv({
          facility: searchParams.get('facility') || undefined,
          month: searchParams.get('month') || undefined,
          date: searchParams.get('date') || undefined,
        })
        zip.append(csvContent, { name: `${scopeId}_linelist.csv` })
      } catch (err) {
        console.warn('Failed to embed linelist CSV in batch zip:', err)
      }
    }

    ;(async () => {
      try {
        const CONCURRENCY = 6
        const queue = [...archiveFiles]
        const worker = async () => {
          while (queue.length > 0) {
            const file = queue.shift()
            if (!file) break
            try {
              const res = await streamDriveFile(file.id)
              if (res.ok && res.body) {
                // @ts-expect-error Node/Web Readable interop
                zip.append(Readable.fromWeb(res.body), { name: file.relativePath })
              }
            } catch (fileErr) {
              console.warn(`Skipping Drive file ${file.id}:`, fileErr)
            }
          }
        }
        await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()))
        await zip.finalize()
      } catch (pipelineErr) {
        console.error('Error in Drive streaming zip pipeline:', pipelineErr)
        try {
          zip.destroy(pipelineErr instanceof Error ? pipelineErr : undefined)
        } catch {
          // ignore
        }
      }
    })()

    return new Response(webStream as unknown as BodyInit, {
      status: 200,
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': `attachment; filename="${scopeId}_archive.zip"`,
        'Cache-Control': 'no-cache, no-store',
      },
    })
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Internal error processing batch download'
    console.error('Batch download route error:', error)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
