'use client'

import { useState, useEffect } from 'react'
import { ZoomIn, ZoomOut, RotateCw, RefreshCw, ExternalLink, Download, AlertTriangle, Maximize2, Minimize2, FileX } from 'lucide-react'

interface PdfReportViewerProps {
  fileUrl: string
  filename: string
  onClose?: () => void
  isMaximized?: boolean
  onToggleMaximize?: () => void
  onSwitchToXray?: () => void
}

function proxyUrl(raw: string) {
  if (!raw) return ''
  if (raw.startsWith('/api/v1/') || raw.startsWith('http://') || raw.startsWith('https://')) {
    return raw
  }
  return `/api/v1/proxy?url=${encodeURIComponent(raw)}`
}

export default function PdfReportViewer({ fileUrl, filename, onClose, isMaximized, onToggleMaximize, onSwitchToXray }: PdfReportViewerProps) {
  const [zoom, setZoom] = useState(100)
  const [rotation, setRotation] = useState(0)
  const [loaded, setLoaded] = useState(false)
  const [errored, setErrored] = useState(false)

  const proxied = proxyUrl(fileUrl)

  useEffect(() => {
    if (!fileUrl) {
      setLoaded(true)
      setErrored(true)
      return
    }
    setLoaded(true)
    setErrored(false)
  }, [fileUrl])

  return (
    <div className={`flex flex-col rounded-2xl bg-white border border-slate-200 overflow-hidden shadow-md transition-all duration-300 ${isMaximized ? 'fixed inset-4 z-50 rounded-2xl shadow-2xl' : 'relative'}`}>
      {/* TOOLBAR (WHITE THEME) */}
      <div className="flex items-center justify-between px-4 py-3 bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-700 gap-2 flex-wrap">
        <div className="flex items-center gap-1.5">
          <button onClick={() => setZoom(z => Math.min(z + 20, 250))}
            className="p-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 hover:text-indigo-600 transition-colors shadow-2xs" title="Zoom In">
            <ZoomIn className="w-4 h-4" />
          </button>
          <button onClick={() => setZoom(z => Math.max(z - 20, 40))}
            className="p-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 hover:text-indigo-600 transition-colors shadow-2xs" title="Zoom Out">
            <ZoomOut className="w-4 h-4" />
          </button>
          <button onClick={() => setRotation(r => (r + 90) % 360)}
            className="p-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 hover:text-indigo-600 transition-colors shadow-2xs" title="Rotate">
            <RotateCw className="w-4 h-4" />
          </button>
          <span className="text-[11px] font-extrabold text-indigo-700 px-2.5 py-0.5 rounded-lg bg-indigo-50 border border-indigo-200">
            {zoom}%
          </span>
        </div>
        
        <div className="flex items-center gap-2">
          {fileUrl && !errored && (
            <>
              <a href={fileUrl} target="_blank" rel="noopener noreferrer"
                className="p-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 hover:text-indigo-600 transition-colors shadow-2xs" title="Open in new tab">
                <ExternalLink className="w-4 h-4" />
              </a>
              <a href={proxied} download={filename}
                className="p-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 hover:text-indigo-600 transition-colors shadow-2xs" title="Download PDF">
                <Download className="w-4 h-4" />
              </a>
            </>
          )}
          <button onClick={() => { setZoom(100); setRotation(0) }}
            className="px-2.5 py-1 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-[11px] font-bold transition-colors shadow-2xs">
            Reset Zoom
          </button>
          {onToggleMaximize && (
            <button onClick={onToggleMaximize} className="p-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 hover:text-indigo-600 transition-colors shadow-2xs" title={isMaximized ? "Minimize" : "Maximize"}>
              {isMaximized ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
          )}
        </div>
      </div>

      {/* PDF VIEWPORT */}
      <div
        className="relative bg-slate-100 overflow-auto flex items-center justify-center p-4"
        style={{ height: isMaximized ? 'calc(100vh - 120px)' : '620px' }}
      >
        {/* Loading skeleton */}
        {!loaded && !errored && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-white/90 z-10">
            <RefreshCw className="w-7 h-7 text-indigo-600 animate-spin" />
            <p className="text-xs font-bold text-slate-700">Loading Authentic PDF Report…</p>
            <p className="text-[10px] text-slate-500 max-w-[220px] text-center truncate">{filename}</p>
          </div>
        )}

        {errored ? (
          <div className="flex flex-col items-center justify-center p-8 text-center max-w-md bg-white rounded-2xl border border-slate-200 shadow-sm">
            <FileX className="w-12 h-12 text-slate-400 mb-3" />
            <h4 className="text-base font-bold text-slate-900 mb-1">No PDF Diagnostic Report File</h4>
            <p className="text-xs text-slate-500 mb-4">
              This screening record contains an authentic DICOM X-Ray image study without a separate PDF report.
            </p>
            {onSwitchToXray && (
              <button
                onClick={onSwitchToXray}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors shadow-sm"
              >
                View Authentic DICOM X-Ray
              </button>
            )}
          </div>
        ) : (
          <div
            className="w-full h-full flex items-center justify-center transition-transform duration-200"
            style={{
              transform: `scale(${zoom / 100}) rotate(${rotation}deg)`,
              transformOrigin: 'center center'
            }}
          >
            <iframe
              src={proxied || fileUrl}
              className="w-full h-full min-h-[580px] rounded-xl border border-slate-300 shadow-md bg-white"
              title={filename}
              onLoad={() => setLoaded(true)}
              onError={() => { setLoaded(true); setErrored(true) }}
            />
          </div>
        )}
      </div>
    </div>
  )
}
