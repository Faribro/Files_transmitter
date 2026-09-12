'use client'

import React, { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Download, X, FolderCheck, HardDrive, Zap, ShieldCheck, CheckCircle2,
  AlertTriangle, Pause, Play, RefreshCw, Cpu, Activity, Database,
  ArrowRight, FileSpreadsheet, FileText, Image as ImageIcon, Layers,
  ExternalLink, ChevronDown, ChevronUp, Sparkles
} from 'lucide-react'
import RocketOrbitAnimation from './RocketOrbitAnimation'
import {
  ClinicalDownloadOrchestrator,
  DownloadTelemetry,
  ManifestResponse
} from '@/lib/downloadEngine'

interface BatchDownloadModalProps {
  isOpen: boolean
  onClose: () => void
  facility: 'AKROSS' | 'DAVO'
  activeMonth?: string | null
  activeDate?: string | null
}

export default function BatchDownloadModal({
  isOpen,
  onClose,
  facility,
  activeMonth,
  activeDate,
}: BatchDownloadModalProps) {
  // Config state
  const [scope, setScope] = useState<'month' | 'facility' | 'date'>('month')
  const [selectedMonth, setSelectedMonth] = useState<string>(activeMonth || '2026-04')
  const [includeDcm, setIncludeDcm] = useState(true)
  const [includePdf, setIncludePdf] = useState(true)
  const [includeLinelist, setIncludeLinelist] = useState(true)
  const [suspectedOnly, setSuspectedOnly] = useState(false)
  const [engine, setEngine] = useState<'direct' | 'zip'>('direct')
  const [concurrency, setConcurrency] = useState(10)
  const [showAdvanced, setShowAdvanced] = useState(false)

  // Execution state
  const [isExecuting, setIsExecuting] = useState(false)
  const [isDone, setIsDone] = useState(false)
  const [telemetry, setTelemetry] = useState<DownloadTelemetry | null>(null)
  const [manifestInfo, setManifestInfo] = useState<ManifestResponse | null>(null)
  const [isLoadingManifest, setIsLoadingManifest] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const orchestratorRef = useRef<ClinicalDownloadOrchestrator | null>(null)

  // Update default scope based on incoming activeMonth or activeDate
  useEffect(() => {
    if (activeDate) {
      setScope('date')
    } else if (activeMonth) {
      setScope('month')
      setSelectedMonth(activeMonth)
    } else {
      setScope('month')
      setSelectedMonth('2026-04')
    }
  }, [activeMonth, activeDate, isOpen])

  // Pre-warm HTTP/3 QUIC connection when modal opens
  useEffect(() => {
    if (isOpen) {
      const probe = new ClinicalDownloadOrchestrator({ facility })
      probe.prewarm()
    }
  }, [isOpen, facility])

  // Fetch estimated manifest stats when configuration changes
  useEffect(() => {
    if (!isOpen || isExecuting) return

    let isMounted = true
    setIsLoadingManifest(true)
    setErrorMessage(null)

    const fileType = includeDcm && includePdf ? 'all' : includeDcm ? 'dcm' : 'pdf'
    const targetMonth = scope === 'facility' ? undefined : (selectedMonth || '2026-04')
    const targetDate = scope === 'date' ? (activeDate || undefined) : undefined

    const orch = new ClinicalDownloadOrchestrator({
      facility,
      month: targetMonth,
      date: targetDate,
      suspectedOnly,
      fileTypes: fileType,
      includeLinelist,
      initialConcurrency: concurrency,
    })

    orch.fetchManifest()
      .then(m => {
        if (isMounted) {
          setManifestInfo(m)
          setIsLoadingManifest(false)
        }
      })
      .catch(err => {
        if (isMounted) {
          console.warn('Manifest preview fetch error:', err)
          setIsLoadingManifest(false)
        }
      })

    return () => {
      isMounted = false
    }
  }, [isOpen, facility, scope, selectedMonth, activeDate, suspectedOnly, includeDcm, includePdf, includeLinelist, isExecuting, concurrency])

  // Handle direct-to-disk execution
  const handleStartDownload = async () => {
    setErrorMessage(null)

    if (!includeDcm && !includePdf && !includeLinelist) {
      setErrorMessage('Please select at least one asset type (DICOM, PDF, or Linelist CSV).')
      return
    }

    const fileType = includeDcm && includePdf ? 'all' : includeDcm ? 'dcm' : 'pdf'
    const targetMonth = scope === 'facility' ? undefined : (selectedMonth || '2026-04')
    const targetDate = scope === 'date' ? (activeDate || undefined) : undefined

    // Option B: Streamed ZIP (Browser native download manager)
    if (engine === 'zip') {
      const params = new URLSearchParams()
      params.set('facility', facility)
      if (targetMonth) params.set('month', targetMonth)
      if (targetDate) params.set('date', targetDate)
      if (suspectedOnly) params.set('suspected_only', 'true')
      params.set('file_types', fileType)
      params.set('include_linelist', includeLinelist ? 'true' : 'false')

      const zipUrl = `/api/v1/files/download-batch?${params.toString()}`
      window.location.href = zipUrl
      onClose()
      return
    }

    // Option A: Direct-to-Disk High-Speed Pipeline (FileSystem Access API)
    try {
      if (typeof window === 'undefined' || !(window as any).showDirectoryPicker) {
        setErrorMessage('FileSystem Access API is not supported in this browser. Please switch to "Streamed ZIP" mode or use Google Chrome / Microsoft Edge.')
        return
      }

      setIsExecuting(true)
      setIsDone(false)

      const orchestrator = new ClinicalDownloadOrchestrator({
        facility,
        month: targetMonth,
        date: targetDate,
        suspectedOnly,
        fileTypes: fileType,
        includeLinelist,
        initialConcurrency: concurrency,
        maxConcurrency: 20,
      })

      orchestratorRef.current = orchestrator

      orchestrator.onTelemetry((t) => {
        setTelemetry(t)
        if (t.state === 'completed') {
          setIsExecuting(false)
          setIsDone(true)
        } else if (t.state === 'cancelled') {
          setIsExecuting(false)
        }
      })

      await orchestrator.start()
    } catch (err: any) {
      console.error('Download start error:', err)
      setIsExecuting(false)
      setErrorMessage(err.message || 'Failed to start download pipeline')
    }
  }

  const handlePauseResume = () => {
    if (!orchestratorRef.current || !telemetry) return
    if (telemetry.state === 'paused') {
      orchestratorRef.current.resume()
    } else {
      orchestratorRef.current.pause()
    }
  }

  const handleCancel = () => {
    if (orchestratorRef.current) {
      orchestratorRef.current.cancel()
    }
    setIsExecuting(false)
  }

  if (!isOpen) return null

  const formatBytes = (bytes: number) => {
    if (!bytes || bytes === 0) return '0 B'
    const k = 1024
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return `${(bytes / Math.pow(k, i)).toFixed(1)} ${sizes[i]}`
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-xl animate-in fade-in duration-200">
      <div className="relative w-full max-w-3xl overflow-hidden rounded-3xl border border-slate-700/70 bg-gradient-to-b from-slate-900 via-slate-900/95 to-slate-950 text-white shadow-2xl shadow-cyan-950/40">

        {/* TOP GLOW ACCENT BAR */}
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-sky-500 via-cyan-400 to-indigo-500" />

        {/* MODAL HEADER */}
        <div className="flex items-center justify-between border-b border-slate-800/80 px-6 py-4 bg-slate-950/50">
          <div className="flex items-center gap-3">
            {/* User Rocket Animation Mini Icon */}
            <div className="flex items-center justify-center w-9 h-9 rounded-xl bg-slate-800/90 border border-slate-700/80 shadow-inner">
              <RocketOrbitAnimation size="xs" speed={isExecuting ? 'turbo' : 'normal'} isActive={true} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-black tracking-tight text-white">
                  Systematic Clinical Archive Downloader
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-sky-500/20 text-sky-400 border border-sky-500/30">
                  HTTP/3 QUIC
                </span>
              </div>
              <p className="text-[11px] font-semibold text-slate-400">
                {facility} Clinical Intervention · High-Concurrency Multi-Stream Pipeline
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              if (isExecuting) {
                if (confirm('Download in progress. Are you sure you want to abort?')) {
                  handleCancel()
                  onClose()
                }
              } else {
                onClose()
              }
            }}
            className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800/60 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* MODAL BODY */}
        <div className="p-6 max-h-[82vh] overflow-y-auto space-y-6">

          {/* ACTIVE DOWNLOAD HUD VIEW */}
          {isExecuting && telemetry && (
            <div className="space-y-6">
              {/* HERO TELEMETRY SPEEDOMETER */}
              <div className="relative rounded-2xl border border-sky-500/30 bg-gradient-to-br from-sky-950/40 via-slate-900/60 to-slate-950 p-6 overflow-hidden">
                <div className="absolute -right-6 -bottom-6 opacity-30 pointer-events-none">
                  <RocketOrbitAnimation size="lg" speed="turbo" isActive={true} />
                </div>

                <div className="flex flex-col sm:flex-row items-center justify-between gap-6 relative z-10">
                  {/* Rocket Animation Stage */}
                  <div className="flex items-center gap-4">
                    <RocketOrbitAnimation size="md" speed="turbo" isActive={telemetry.state === 'running'} />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-3xl sm:text-4xl font-black font-mono tracking-tight text-sky-400">
                          {telemetry.instantSpeedMBs}
                        </span>
                        <span className="text-sm font-black text-sky-300/80">MB/s</span>
                      </div>
                      <div className="flex items-center gap-3 mt-1 text-xs text-slate-400">
                        <span className="flex items-center gap-1 text-emerald-400 font-mono">
                          <Activity className="w-3.5 h-3.5" />
                          {telemetry.averageLatencyMs}ms RTT
                        </span>
                        <span>·</span>
                        <span className="font-mono text-cyan-300">
                          {telemetry.concurrencyLimit} Active Streams
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* ETA & Status Info */}
                  <div className="text-right sm:border-l sm:border-slate-800/80 sm:pl-6 space-y-1">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Estimated Remaining
                    </p>
                    <p className="text-xl font-mono font-black text-white">
                      {telemetry.etaSeconds > 0
                        ? `${Math.floor(telemetry.etaSeconds / 60)}m ${telemetry.etaSeconds % 60}s`
                        : 'Calculating…'}
                    </p>
                    <p className="text-xs text-slate-400 font-medium">
                      {telemetry.completedFiles} of {telemetry.totalFiles} files written
                    </p>
                  </div>
                </div>

                {/* PROGRESS BAR */}
                <div className="mt-6 space-y-2 relative z-10">
                  <div className="flex justify-between text-xs font-mono">
                    <span className="text-sky-300 font-bold">
                      {formatBytes(telemetry.transferredBytes)} / {formatBytes(telemetry.totalBytes)}
                    </span>
                    <span className="text-white font-black">{telemetry.progressPercent}%</span>
                  </div>
                  <div className="h-3 w-full rounded-full bg-slate-800/80 overflow-hidden p-0.5 border border-slate-700/50">
                    <motion.div
                      className="h-full rounded-full bg-gradient-to-r from-sky-500 via-cyan-400 to-emerald-400"
                      initial={{ width: 0 }}
                      animate={{ width: `${telemetry.progressPercent}%` }}
                      transition={{ ease: 'easeOut', duration: 0.3 }}
                    />
                  </div>
                </div>
              </div>

              {/* CONCURRENT PIPELINE MATRIX */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <Cpu className="w-3.5 h-3.5 text-sky-400" />
                    Multiplexed Stream Pipeline Matrix ({telemetry.activePipelines.length} Channels)
                  </h4>
                  {telemetry.retryingFiles > 0 && (
                    <span className="text-[11px] text-amber-400 flex items-center gap-1 font-semibold">
                      <RefreshCw className="w-3 h-3 animate-spin" />
                      {telemetry.retryingFiles} retrying chunks
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2">
                  {telemetry.activePipelines.map((ch) => (
                    <div
                      key={ch.channelId}
                      className={`p-2 rounded-xl border text-[10px] font-mono transition-colors ${
                        ch.status === 'fetching' || ch.status === 'writing'
                          ? 'border-sky-500/50 bg-sky-950/30 text-sky-200'
                          : ch.status === 'retrying'
                            ? 'border-amber-500/50 bg-amber-950/30 text-amber-200'
                            : 'border-slate-800 bg-slate-900/40 text-slate-500'
                      }`}
                    >
                      <div className="flex items-center justify-between font-bold">
                        <span>P#{ch.channelId}</span>
                        <span className={`w-2 h-2 rounded-full ${
                          ch.status === 'fetching' || ch.status === 'writing'
                            ? 'bg-sky-400 animate-ping'
                            : ch.status === 'retrying'
                              ? 'bg-amber-400 animate-pulse'
                              : 'bg-slate-700'
                        }`} />
                      </div>
                      <div className="truncate mt-1 text-[9px] text-slate-400">
                        {ch.currentFile || 'Idle slot'}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* CONTROLS */}
              <div className="flex items-center justify-between pt-2 border-t border-slate-800/80">
                <button
                  onClick={handlePauseResume}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white transition-colors flex items-center gap-2"
                >
                  {telemetry.state === 'paused' ? (
                    <>
                      <Play className="w-4 h-4 text-emerald-400" /> Resume Download
                    </>
                  ) : (
                    <>
                      <Pause className="w-4 h-4 text-amber-400" /> Pause Transfer
                    </>
                  )}
                </button>

                <button
                  onClick={handleCancel}
                  className="px-4 py-2 rounded-xl bg-red-950/40 hover:bg-red-900/60 border border-red-800/60 text-xs font-bold text-red-300 transition-colors"
                >
                  Cancel / Abort
                </button>
              </div>
            </div>
          )}

          {/* COMPLETED SUCCESS BANNER */}
          {isDone && (
            <div className="py-8 text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/10">
                <CheckCircle2 className="w-9 h-9" />
              </div>
              <div>
                <h4 className="text-lg font-black text-white">Clinical Archive Successfully Downloaded!</h4>
                <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
                  All medical assets and authoritative linelist records have been systematically streamed and verified to your local directory.
                </p>
              </div>
              <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 max-w-sm mx-auto text-xs font-mono space-y-1 text-slate-300">
                <div className="flex justify-between">
                  <span className="text-slate-500">Total Encounters:</span>
                  <span className="font-bold text-white">{manifestInfo?.total_patients}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Files Written:</span>
                  <span className="font-bold text-white">{manifestInfo?.total_files}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Transferred Volume:</span>
                  <span className="font-bold text-emerald-400">{formatBytes(manifestInfo?.total_bytes || 0)}</span>
                </div>
              </div>
              <button
                onClick={onClose}
                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 text-white text-xs font-black hover:brightness-110 shadow-lg shadow-sky-500/20 transition-all"
              >
                Close Window
              </button>
            </div>
          )}

          {/* CONFIGURATION VIEW (WHEN NOT RUNNING) */}
          {!isExecuting && !isDone && (
            <div className="space-y-6">

              {/* SCOPE SELECTION */}
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  1. Archive Scope
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {/* Option 1: Selected Month */}
                  <button
                    onClick={() => setScope('month')}
                    className={`p-3 rounded-2xl border text-left transition-all ${
                      scope === 'month'
                        ? 'border-sky-500 bg-sky-950/40 text-white ring-1 ring-sky-500/50 shadow-lg shadow-sky-950/50'
                        : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    <div className="font-black text-xs text-white">Specific Operational Month</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">e.g. April 2026 Batch</div>
                    <select
                      disabled={scope !== 'month'}
                      value={selectedMonth}
                      onChange={(e) => setSelectedMonth(e.target.value)}
                      onClick={(e) => e.stopPropagation()}
                      className="mt-2 w-full px-2 py-1 rounded-lg bg-slate-950 border border-slate-700 text-xs font-bold text-white focus:outline-none focus:border-sky-400"
                    >
                      <option value="2026-01">January 2026</option>
                      <option value="2026-02">February 2026</option>
                      <option value="2026-03">March 2026</option>
                      <option value="2026-04">April 2026</option>
                      <option value="2026-05">May 2026</option>
                      <option value="2026-06">June 2026</option>
                      <option value="2026-07">July 2026 (Supp.)</option>
                    </select>
                  </button>

                  {/* Option 2: Active Date Batch (if available) */}
                  <button
                    onClick={() => setScope('date')}
                    disabled={!activeDate}
                    className={`p-3 rounded-2xl border text-left transition-all ${
                      !activeDate
                        ? 'opacity-40 cursor-not-allowed border-slate-800/40 bg-slate-900/20'
                        : scope === 'date'
                          ? 'border-sky-500 bg-sky-950/40 text-white ring-1 ring-sky-500/50 shadow-lg shadow-sky-950/50'
                          : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    <div className="font-black text-xs text-white">Active Screening Date</div>
                    <div className="text-[11px] text-slate-400 mt-0.5 truncate">
                      {activeDate || 'Navigate into date to enable'}
                    </div>
                    {activeDate && (
                      <span className="inline-block mt-2 px-2 py-0.5 rounded-md text-[10px] font-mono bg-sky-500/20 text-sky-400 border border-sky-500/30">
                        {activeDate}
                      </span>
                    )}
                  </button>

                  {/* Option 3: Entire Facility Archive */}
                  <button
                    onClick={() => setScope('facility')}
                    className={`p-3 rounded-2xl border text-left transition-all ${
                      scope === 'facility'
                        ? 'border-sky-500 bg-sky-950/40 text-white ring-1 ring-sky-500/50 shadow-lg shadow-sky-950/50'
                        : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    <div className="font-black text-xs text-white">Full Facility Archive</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">All 2026 batches combined</div>
                    <span className="inline-block mt-2 px-2 py-0.5 rounded-md text-[10px] font-mono bg-amber-500/20 text-amber-300 border border-amber-500/30">
                      {facility === 'AKROSS' ? '~58,853 Encounters' : '~26,000 Encounters'}
                    </span>
                  </button>
                </div>
              </div>

              {/* ASSET CHECKBOXES */}
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  2. Included Clinical Assets
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="flex items-center gap-3 p-3 rounded-2xl bg-slate-900/70 border border-slate-800 hover:border-slate-700 cursor-pointer transition-colors">
                    <input
                      type="checkbox"
                      checked={includeDcm}
                      onChange={(e) => setIncludeDcm(e.target.checked)}
                      className="w-4 h-4 rounded text-sky-500 focus:ring-sky-400 bg-slate-800 border-slate-700"
                    />
                    <div>
                      <div className="text-xs font-black text-white flex items-center gap-1.5">
                        <ImageIcon className="w-3.5 h-3.5 text-sky-400" /> DICOM Studies
                      </div>
                      <div className="text-[10px] text-slate-400">High-res .dcm scans</div>
                    </div>
                  </label>

                  <label className="flex items-center gap-3 p-3 rounded-2xl bg-slate-900/70 border border-slate-800 hover:border-slate-700 cursor-pointer transition-colors">
                    <input
                      type="checkbox"
                      checked={includePdf}
                      onChange={(e) => setIncludePdf(e.target.checked)}
                      className="w-4 h-4 rounded text-sky-500 focus:ring-sky-400 bg-slate-800 border-slate-700"
                    />
                    <div>
                      <div className="text-xs font-black text-white flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5 text-cyan-400" /> AI PDF Reports
                      </div>
                      <div className="text-[10px] text-slate-400">CAD4TB findings .pdf</div>
                    </div>
                  </label>

                  <label className="flex items-center gap-3 p-3 rounded-2xl bg-slate-900/70 border border-slate-800 hover:border-slate-700 cursor-pointer transition-colors">
                    <input
                      type="checkbox"
                      checked={includeLinelist}
                      onChange={(e) => setIncludeLinelist(e.target.checked)}
                      className="w-4 h-4 rounded text-sky-500 focus:ring-sky-400 bg-slate-800 border-slate-700"
                    />
                    <div>
                      <div className="text-xs font-black text-white flex items-center gap-1.5">
                        <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" /> Linelist Index
                      </div>
                      <div className="text-[10px] text-slate-400">CSV data spreadsheet</div>
                    </div>
                  </label>
                </div>
              </div>

              {/* ENGINE SELECTION */}
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  3. Download Pipeline Engine
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Direct-to-Disk */}
                  <div
                    onClick={() => setEngine('direct')}
                    className={`p-3.5 rounded-2xl border cursor-pointer transition-all ${
                      engine === 'direct'
                        ? 'border-sky-500 bg-sky-950/40 ring-1 ring-sky-500/40 shadow-md shadow-sky-950/50'
                        : 'border-slate-800 bg-slate-900/60 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-white flex items-center gap-2">
                        <HardDrive className="w-4 h-4 text-sky-400" />
                        Direct-to-Disk Folder Sync
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                        Fastest · Zero RAM
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1.5 leading-relaxed">
                      Streams directly into a selected local folder via FileSystem Access API with 10–20 parallel pipelines. Eliminates ZIP decompression wait time.
                    </p>
                  </div>

                  {/* Streamed ZIP */}
                  <div
                    onClick={() => setEngine('zip')}
                    className={`p-3.5 rounded-2xl border cursor-pointer transition-all ${
                      engine === 'zip'
                        ? 'border-sky-500 bg-sky-950/40 ring-1 ring-sky-500/40 shadow-md shadow-sky-950/50'
                        : 'border-slate-800 bg-slate-900/60 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-white flex items-center gap-2">
                        <Download className="w-4 h-4 text-cyan-400" />
                        Zero-Disk Streamed ZIP
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-sky-500/20 text-sky-300 border border-sky-500/30">
                        Universal Compatibility
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1.5 leading-relaxed">
                      Generates on-the-fly chunked ZIP using Level 0 STORE (zero CPU bottleneck). Handled directly by native browser download manager.
                    </p>
                  </div>
                </div>
              </div>

              {/* ADVANCED TUNING COLLAPSIBLE */}
              <div className="border-t border-slate-800/80 pt-3">
                <button
                  type="button"
                  onClick={() => setShowAdvanced(!showAdvanced)}
                  className="flex items-center gap-2 text-xs font-bold text-slate-400 hover:text-white transition-colors"
                >
                  {showAdvanced ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  <span>Advanced Performance Tuning (AIMD Concurrency, Range Chunks)</span>
                </button>

                {showAdvanced && (
                  <div className="mt-3 p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-4 text-xs">
                    <div>
                      <div className="flex justify-between font-bold text-slate-300 mb-1">
                        <span>Concurrent Stream Workers (AIMD Target):</span>
                        <span className="text-sky-400 font-mono">{concurrency} Parallel Slots</span>
                      </div>
                      <input
                        type="range"
                        min={4}
                        max={20}
                        value={concurrency}
                        onChange={(e) => setConcurrency(parseInt(e.target.value, 10))}
                        className="w-full accent-sky-400 cursor-pointer"
                      />
                      <p className="text-[10px] text-slate-500 mt-0.5">
                        Over HTTP/3 QUIC, 10–16 streams fully saturate high-speed fiber without head-of-line blocking.
                      </p>
                    </div>

                    <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={suspectedOnly}
                        onChange={(e) => setSuspectedOnly(e.target.checked)}
                        className="w-4 h-4 rounded text-sky-500 bg-slate-800 border-slate-700"
                      />
                      <span>Only download records flagged as <strong>Suspected / Abnormal</strong></span>
                    </label>
                  </div>
                )}
              </div>

              {/* INVENTORY PREVIEW METRICS BAR */}
              <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-mono">
                <div className="flex items-center gap-4">
                  <div>
                    <span className="text-slate-500">Target Encounters: </span>
                    <span className="font-bold text-white">
                      {isLoadingManifest ? 'Calculating…' : (manifestInfo?.total_patients || 0).toLocaleString()}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Total Files: </span>
                    <span className="font-bold text-sky-400">
                      {isLoadingManifest ? '…' : (manifestInfo?.total_files || 0).toLocaleString()}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Est. Size: </span>
                    <span className="font-bold text-emerald-400">
                      {isLoadingManifest ? '…' : formatBytes(manifestInfo?.total_bytes || 0)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-full text-[10px] bg-sky-500/10 text-sky-400 border border-sky-500/20">
                    Direct Azure Blob
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    Store-Mode Level 0
                  </span>
                </div>
              </div>

              {/* ERROR ALERT */}
              {errorMessage && (
                <div className="p-3 rounded-xl bg-red-950/50 border border-red-800/60 text-red-300 text-xs flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-red-400" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {/* ACTION FOOTER */}
              <div className="flex items-center justify-between pt-3 border-t border-slate-800/80">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-xs font-bold text-slate-300 transition-colors"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={handleStartDownload}
                  disabled={isLoadingManifest}
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-sky-500 via-cyan-500 to-blue-600 text-white text-xs font-black hover:brightness-110 shadow-lg shadow-sky-500/25 transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <RocketOrbitAnimation size="xs" speed="turbo" isActive={true} />
                  <span>Engage High-Speed Download</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

            </div>
          )}

        </div>
      </div>
    </div>
  )
}
