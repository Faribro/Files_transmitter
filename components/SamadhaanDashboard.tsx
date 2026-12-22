'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  ArrowLeft,
  ChevronRight,
  Download,
  Eye,
  FileText,
  Folder,
  LayoutGrid,
  List,
  ScanLine,
  X,
} from 'lucide-react'
import TopHeader from './TopHeader'
import KpiSummaryBar from './KpiSummaryBar'
import DriveFolderTile from './DriveFolderTile'
import UploadHeatmapCard from './UploadHeatmapCard'
import MissingFilesCard from './MissingFilesCard'
import TelemetryCard from './TelemetryCard'
import PdfReportViewer from './PdfReportViewer'
import DicomViewer from './DicomViewer'
import type { DriveFileSummary, DriveTreeResponse, FolderSummary } from '@/lib/driveIndex'

type SortKey = 'name_asc' | 'name_desc' | 'files_desc'

function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '—'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1_048_576) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1_048_576).toFixed(2)} MB`
}

export default function SamadhaanDashboard({ initialFolderName }: { initialFolderName?: string }) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const folderIdFromUrl = searchParams.get('folderId') || ''

  const [tree, setTree] = useState<DriveTreeResponse | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSyncing, setIsSyncing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [burningFolderId, setBurningFolderId] = useState<string | null>(null)
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [sortKey, setSortKey] = useState<SortKey>('name_asc')
  const [activeFile, setActiveFile] = useState<DriveFileSummary | null>(null)
  const [isViewerMaximized, setIsViewerMaximized] = useState(false)
  const [didAutoResolveInitial, setDidAutoResolveInitial] = useState(false)

  const fetchTree = useCallback(async (folderId?: string): Promise<DriveTreeResponse> => {
    const qs = new URLSearchParams()
    if (folderId) qs.set('folderId', folderId)
    const res = await fetch(`/api/v1/drive/tree${qs.toString() ? `?${qs.toString()}` : ''}`, {
      cache: 'no-store',
    })
    const json = (await res.json()) as DriveTreeResponse & { error?: string }
    if (!res.ok) {
      throw new Error(json.error || `Failed to load Drive folder (HTTP ${res.status})`)
    }
    return json
  }, [])

  const loadFolder = useCallback(
    async (folderId?: string, pushUrl = true) => {
      setIsLoading(true)
      setError(null)
      try {
        const data = await fetchTree(folderId)
        setTree(data)
        if (pushUrl) {
          const url = data.currentFolder.isRoot
            ? '/'
            : `/?folderId=${encodeURIComponent(data.currentFolder.id)}`
          router.push(url, { scroll: false })
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load Drive archive')
      } finally {
        setIsLoading(false)
      }
    },
    [fetchTree, router]
  )

  useEffect(() => {
    let active = true
    ;(async () => {
      setIsLoading(true)
      setError(null)
      try {
        const data = await fetchTree(folderIdFromUrl || undefined)
        if (!active) return
        if (initialFolderName && !folderIdFromUrl && !didAutoResolveInitial && data.configured) {
          setDidAutoResolveInitial(true)
          const match = data.folders.find(
            (f) => f.name.toLowerCase() === initialFolderName.toLowerCase()
          )
          if (match) {
            const sub = await fetchTree(match.id)
            if (!active) return
            setTree(sub)
            router.replace(`/?folderId=${encodeURIComponent(match.id)}`, { scroll: false })
            return
          }
        }
        setTree(data)
      } catch (err) {
        if (!active) return
        setError(err instanceof Error ? err.message : 'Unable to load Drive archive')
      } finally {
        if (active) setIsLoading(false)
      }
    })()
    return () => {
      active = false
    }
  }, [fetchTree, folderIdFromUrl, initialFolderName, didAutoResolveInitial, router])

  const handleOpenFolder = useCallback(
    async (folder: FolderSummary) => {
      if (burningFolderId) return
      setBurningFolderId(folder.id)
      setActiveFile(null)

      const burnTimer = new Promise((resolve) => setTimeout(resolve, 500))
      const dataPromise = fetchTree(folder.id)

      try {
        const [, nextTree] = await Promise.all([burnTimer, dataPromise])
        setTree(nextTree)
        router.push(`/?folderId=${encodeURIComponent(nextTree.currentFolder.id)}`, { scroll: false })
      } catch (err) {
        await burnTimer
        setError(err instanceof Error ? err.message : 'Failed to open folder')
      } finally {
        setBurningFolderId(null)
      }
    },
    [burningFolderId, fetchTree, router]
  )

  const handleSync = useCallback(async () => {
    setIsSyncing(true)
    setError(null)
    try {
      await fetch('/api/v1/drive/sync', { method: 'POST' })
      await loadFolder(tree?.currentFolder.isRoot ? undefined : tree?.currentFolder.id, false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Drive sync failed')
    } finally {
      setIsSyncing(false)
    }
  }, [loadFolder, tree])

  const sortedFolders = useMemo(() => {
    const list = [...(tree?.folders || [])]
    if (sortKey === 'name_asc') list.sort((a, b) => a.name.localeCompare(b.name))
    else if (sortKey === 'name_desc') list.sort((a, b) => b.name.localeCompare(a.name))
    else list.sort((a, b) => b.totalFiles - a.totalFiles)
    return list
  }, [tree?.folders, sortKey])

  const pdfFiles = useMemo(
    () => (tree?.files || []).filter((f) => f.ext === 'pdf'),
    [tree?.files]
  )
  const dcmFiles = useMemo(
    () => (tree?.files || []).filter((f) => f.ext === 'dcm' || f.ext === 'dicom'),
    [tree?.files]
  )

  const isRoot = tree ? tree.currentFolder.isRoot : true
  const breadcrumbs = tree?.currentFolder.breadcrumbs || []
  const parentCrumb = breadcrumbs.length > 1 ? breadcrumbs[breadcrumbs.length - 2] : null

  return (
    <div className="min-h-screen bg-[#F4F6F9] text-slate-900 flex flex-col">
      <TopHeader
        isSyncing={isSyncing}
        onSync={handleSync}
        onGoHome={() => {
          setActiveFile(null)
          loadFolder(undefined, true)
        }}
      />

      <main
        id="main-content"
        className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col gap-5 px-4 py-5 md:px-8"
      >
        {/* Dynamic Context-Aware 4-Card KPI Row (Root Dashboard ONLY — hidden on depth >= 1 for distraction-free browsing) */}
        {isRoot && tree && <KpiSummaryBar kpis={tree.kpis} isLoading={isLoading} />}

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
            {error}
          </div>
        )}

        {/* Main Workspace: Split 2/3 + 1/3 at Root, Full-Width on Deep Dive */}
        <div
          className={`grid flex-1 gap-5 ${
            isRoot ? 'grid-cols-1 lg:grid-cols-12' : 'grid-cols-1'
          }`}
        >
          {/* Left / Full-Width Drive Archive Explorer */}
          <section
            aria-label="Explore Drive File Archive"
            className={`${
              isRoot ? 'lg:col-span-8' : 'w-full'
            } flex flex-col rounded-2xl border border-slate-200 bg-white p-5 md:p-6 shadow-xs`}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h1 className="text-sm font-extrabold uppercase tracking-wider text-slate-900">
                  Explore Drive File Archive
                </h1>
                <p className="mt-1 text-xs text-slate-500">
                  Browse files directly from Google Drive. Click folders to deep dive into month, date, and patient subfolders.
                </p>
              </div>

              {!isRoot && tree?.configured && (
                <a
                  href={`/api/v1/files/download-batch?source=drive&folderId=${encodeURIComponent(
                    tree.currentFolder.id
                  )}`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#0B3C68] bg-[#0B3C68] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#093256]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Batch Download ZIP
                </a>
              )}
            </div>

            {/* Breadcrumb Bar + View & Sort Controls */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                {parentCrumb && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveFile(null)
                      loadFolder(parentCrumb.id, true)
                    }}
                    className="mr-1 inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-700 transition hover:bg-slate-50 hover:text-[#0B3C68]"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Back
                  </button>
                )}

                {breadcrumbs.map((crumb, idx) => {
                  const isLast = idx === breadcrumbs.length - 1
                  return (
                    <React.Fragment key={crumb.id || `crumb-${idx}`}>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveFile(null)
                          loadFolder(idx === 0 ? undefined : crumb.id, true)
                        }}
                        className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-medium transition ${
                          isLast
                            ? 'border-[#0B3C68]/30 bg-sky-50 text-[#0B3C68] font-semibold'
                            : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        <Folder className="h-3 w-3" />
                        {crumb.name}
                      </button>
                      {!isLast && <ChevronRight className="h-3.5 w-3.5 text-slate-400" />}
                    </React.Fragment>
                  )
                })}
              </div>

              <div className="flex items-center gap-2">
                <div className="flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setViewMode('grid')}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-semibold transition ${
                      viewMode === 'grid'
                        ? 'bg-white text-[#0B3C68] shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <LayoutGrid className="h-3.5 w-3.5" />
                    Grid
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('list')}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-semibold transition ${
                      viewMode === 'list'
                        ? 'bg-white text-[#0B3C68] shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <List className="h-3.5 w-3.5" />
                    List
                  </button>
                </div>

                <select
                  aria-label="Sort folders"
                  value={sortKey}
                  onChange={(e) => setSortKey(e.target.value as SortKey)}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-[#0B3C68] focus:outline-none"
                >
                  <option value="name_asc">Sort: Name (A–Z)</option>
                  <option value="name_desc">Sort: Name (Z–A)</option>
                  <option value="files_desc">Sort: Most Files</option>
                </select>
              </div>
            </div>

            {/* Loading / Unconfigured / Empty / Content */}
            {isLoading && !tree ? (
              <div className="grid flex-1 grid-cols-1 gap-6 py-8 sm:grid-cols-2">
                <div className="aspect-[1.08/1] animate-pulse rounded-2xl bg-slate-100" />
                <div className="aspect-[1.08/1] animate-pulse rounded-2xl bg-slate-100" />
              </div>
            ) : tree && !tree.configured ? (
              <div className="my-6 rounded-xl border border-amber-200 bg-amber-50 p-6 text-center">
                <h2 className="text-sm font-bold text-amber-900">Google Drive Connection Required</h2>
                <p className="mt-2 text-xs text-amber-800 max-w-xl mx-auto">{tree.message}</p>
              </div>
            ) : (
              <div className="mt-5 flex-1 space-y-6">
                {/* Subfolders Grid / List */}
                {sortedFolders.length > 0 && (
                  viewMode === 'grid' ? (
                    <div
                      className={`grid gap-6 ${
                        isRoot
                          ? sortedFolders.length <= 2
                            ? 'grid-cols-1 sm:grid-cols-2'
                            : 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-3'
                          : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5'
                      }`}
                    >
                      {sortedFolders.map((folder) => (
                        <DriveFolderTile
                          key={folder.id}
                          folder={folder}
                          size={isRoot ? 'lg' : 'compact'}
                          isBurning={burningFolderId === folder.id}
                          onOpen={handleOpenFolder}
                        />
                      ))}
                    </div>
                  ) : (
                    <div className="overflow-hidden rounded-xl border border-slate-200">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 text-slate-600 font-semibold">
                          <tr>
                            <th className="px-4 py-2.5">Folder</th>
                            <th className="px-4 py-2.5 text-right">Total Files</th>
                            <th className="px-4 py-2.5 text-right">DICOM (.dcm)</th>
                            <th className="px-4 py-2.5 text-right">PDF (.pdf)</th>
                            <th className="px-4 py-2.5 text-right">Size</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {sortedFolders.map((folder) => (
                            <tr
                              key={folder.id}
                              onClick={() => handleOpenFolder(folder)}
                              className="cursor-pointer transition hover:bg-sky-50/50"
                            >
                              <td className="px-4 py-2.5 font-semibold text-[#0B3C68] flex items-center gap-2">
                                <Folder className="h-4 w-4 text-amber-500" />
                                {folder.name}
                              </td>
                              <td className="px-4 py-2.5 text-right font-bold tabular-nums">
                                {folder.totalFiles.toLocaleString()}
                              </td>
                              <td className="px-4 py-2.5 text-right text-teal-700 tabular-nums">
                                {folder.dcmCount.toLocaleString()}
                              </td>
                              <td className="px-4 py-2.5 text-right text-rose-700 tabular-nums">
                                {folder.pdfCount.toLocaleString()}
                              </td>
                              <td className="px-4 py-2.5 text-right text-slate-500 tabular-nums">
                                {formatFileSize(folder.sizeBytes)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )
                )}

                {/* Leaf Level: Separated .pdf AI Screening Report & .dcm Chest X-Ray Cards */}
                {(pdfFiles.length > 0 || dcmFiles.length > 0) && (
                  <div className="space-y-4">
                    <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                      Clinical Files in {tree?.currentFolder.name}
                    </h2>
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      {pdfFiles.map((file) => (
                        <div
                          key={file.id}
                          className="flex flex-col justify-between rounded-xl border border-rose-200/80 bg-rose-50/30 p-4"
                        >
                          <div className="flex items-start gap-3">
                            <img
                              src="/icons/pdf_report_icon.png"
                              alt="PDF Report"
                              className="h-12 w-12 rounded-lg object-contain bg-white border border-rose-100 p-1"
                              onError={(e) => {
                                e.currentTarget.style.display = 'none'
                              }}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-rose-700">
                                <FileText className="h-3.5 w-3.5" />
                                AI Screening Report (.pdf)
                              </div>
                              <div className="mt-1 truncate text-sm font-bold text-slate-900">
                                {file.name}
                              </div>
                              <div className="text-xs text-slate-500">{formatFileSize(file.sizeBytes)}</div>
                            </div>
                          </div>
                          <div className="mt-4 flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setActiveFile(file)}
                              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#0B3C68] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#093256]"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              View Report
                            </button>
                            <a
                              href={file.downloadUrl}
                              className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                            >
                              <Download className="h-3.5 w-3.5" />
                            </a>
                          </div>
                        </div>
                      ))}

                      {dcmFiles.map((file) => (
                        <div
                          key={file.id}
                          className="flex flex-col justify-between rounded-xl border border-teal-200/80 bg-teal-50/30 p-4"
                        >
                          <div className="flex items-start gap-3">
                            <img
                              src="/icons/xray_chest_icon.png"
                              alt="DICOM X-Ray"
                              className="h-12 w-12 rounded-lg object-contain bg-white border border-teal-100 p-1"
                              onError={(e) => {
                                e.currentTarget.style.display = 'none'
                              }}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-teal-700">
                                <ScanLine className="h-3.5 w-3.5" />
                                Chest X-Ray (.dcm)
                              </div>
                              <div className="mt-1 truncate text-sm font-bold text-slate-900">
                                {file.name}
                              </div>
                              <div className="text-xs text-slate-500">{formatFileSize(file.sizeBytes)}</div>
                            </div>
                          </div>
                          <div className="mt-4 flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setActiveFile(file)}
                              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-3 py-2 text-xs font-semibold text-white transition hover:bg-teal-800"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              View X-Ray
                            </button>
                            <a
                              href={file.downloadUrl}
                              className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                            >
                              <Download className="h-3.5 w-3.5" />
                            </a>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Active Clinical Viewer Modal/Panel */}
                {activeFile && (
                  <div className="space-y-2 pt-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-700">
                        Viewing: {activeFile.name}
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveFile(null)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                      >
                        <X className="h-3.5 w-3.5" />
                        Close Viewer
                      </button>
                    </div>
                    {activeFile.ext === 'pdf' ? (
                      <PdfReportViewer
                        fileUrl={activeFile.viewUrl}
                        filename={activeFile.name}
                        onClose={() => setActiveFile(null)}
                        isMaximized={isViewerMaximized}
                        onToggleMaximize={() => setIsViewerMaximized((v) => !v)}
                        onSwitchToXray={
                          dcmFiles[0] ? () => setActiveFile(dcmFiles[0]) : undefined
                        }
                      />
                    ) : (
                      <DicomViewer
                        fileUrl={activeFile.viewUrl}
                        filename={activeFile.name}
                        onClose={() => setActiveFile(null)}
                        isMaximized={isViewerMaximized}
                        onToggleMaximize={() => setIsViewerMaximized((v) => !v)}
                        onSwitchToPdf={
                          pdfFiles[0] ? () => setActiveFile(pdfFiles[0]) : undefined
                        }
                      />
                    )}
                  </div>
                )}

                {sortedFolders.length === 0 && pdfFiles.length === 0 && dcmFiles.length === 0 && (
                  <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-10 text-center text-sm text-slate-500">
                    This Drive folder is currently empty.
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Right Column Analytics (Root level only) */}
          {isRoot && tree && (
            <aside className="flex flex-col gap-5 lg:col-span-4" aria-label="Analytics Summary">
              <UploadHeatmapCard
                heatmap={tree.heatmap}
                totalScreenings={tree.kpis.readyInDrive}
              />
              <MissingFilesCard
                entries={tree.missingBreakdown}
                totalMissing={tree.kpis.missingTotal}
                totalConducted={tree.kpis.totalConducted}
                totalReady={tree.kpis.readyInDrive}
              />
              <TelemetryCard telemetry={tree.telemetry} />
            </aside>
          )}
        </div>
      </main>

      <footer className="border-t border-slate-200 bg-white px-4 py-3 text-center text-[11px] font-medium text-slate-500">
        SAMADHAAN OS &bull; National TB Elimination Programme (NTEP) &amp; India HIV/AIDS Alliance Partner Initiative &bull; Supported by MoHFW &amp; State Prison Authorities &bull; Google Cloud Run &amp; Drive API v3
      </footer>
    </div>
  )
}
