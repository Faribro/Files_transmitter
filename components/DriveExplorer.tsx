'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Folder, FolderOpen, FileText, Image as ImageIcon, Search, ChevronRight,
  HardDrive, Download, ExternalLink, ArrowLeft, RefreshCw, CheckCircle,
  AlertTriangle, LayoutGrid, List, FolderPlus, Upload, Maximize2, Minimize2,
  X, Calendar, Building2, ShieldAlert, ShieldCheck, Flame, Filter, Info,
  Layers, Database, FileCheck, CheckCircle2, Clock
} from 'lucide-react'
import DicomViewer from './DicomViewer'
import PdfReportViewer from './PdfReportViewer'
import RealisticFireBurnOverlay from './RealisticFireBurnOverlay'
import AsciiFireEffect from './AsciiFireEffect'
import CompactTypewriterHeader from './CompactTypewriterHeader'
import {
  getMonthlyClinicalMetrics,
  getAllMonthlyMetrics,
  CORE_JAN_JUN_TOTAL,
  CORE_AKROSS_JAN_JUN_TOTAL,
  CORE_DAVO_JAN_JUN_TOTAL,
  SUPPLEMENTAL_AKROSS_JULY_TARGET
} from '@/lib/authoritativeTargets'
import { MonthlyClinicalMetrics, MetricStatus } from '@/lib/clinicalMetrics'

// ─── Types ───────────────────────────────────────────────────────────────────

interface PatientFolder {
  patient_id: string
  date:       string
  facility:   string
  status:     'Suspected' | 'Not Suspected'
  dcm_count:  number
  pdf_count:  number
  total_size: number
  dcm_url:    string
  pdf_url:    string
  dcm_name:   string
  pdf_name:   string
}

interface MonthConfig {
  key: string
  label: string
  desc: string
}

interface DateItem {
  date: string
  total_patients: number
  suspected_count: number
  not_suspected_count: number
  facility_count: number
}

interface FacilityItem {
  facility: string
  total_patients: number
  suspected_count: number
  not_suspected_count: number
}

interface DriveExplorerProps {
  facility:        'AKROSS' | 'DAVO'
  initialMonth?:   string
  onMonthSelect?:  (month: string) => void
}

const generateAllMonths = (): MonthConfig[] => {
  const months: MonthConfig[] = []
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  const monthFullNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
  
  ;[2026, 2027].forEach(year => {
    monthNames.forEach((m, idx) => {
      const mm = String(idx + 1).padStart(2, '0')
      months.push({
        key: `${year}-${mm}`,
        label: `${m} ${year}`,
        desc: `${monthFullNames[idx]} ${year}`
      })
    })
  })

  return months
}

const formatDateLabel = (dateStr: string): string => {
  if (!dateStr) return ''
  const parts = dateStr.split('-')
  if (parts.length !== 3) return dateStr
  const y = parts[0]
  const mIdx = parseInt(parts[1], 10) - 1
  const d = parseInt(parts[2], 10)
  
  const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
  if (mIdx < 0 || mIdx > 11) return dateStr

  const getOrdinal = (n: number) => {
    const s = ['th', 'st', 'nd', 'rd']
    const v = n % 100
    return n + (s[(v - 20) % 10] || s[v] || s[0])
  }

  return `${getOrdinal(d)} ${monthNames[mIdx]} ${y}`
}

const ALL_24_MONTHS = generateAllMonths()

const FACILITY_MONTHS: Record<string, MonthConfig[]> = {
  AKROSS: ALL_24_MONTHS,
  DAVO: ALL_24_MONTHS,
}

// macOS Finder-style folder SVG
function MacFolder({ variant = 'blue', size = 72, className = '' }: { variant?: 'blue' | 'gold' | 'gray' | 'red' | 'green' | 'purple' | 'amber', size?: number, className?: string }) {
  const themes = {
    blue: {
      body: ['#5EB5F5', '#2D9CDB', '#1A7BB8'],
      tab:  ['#74C8FF', '#4AABF0'],
      shine: 'rgba(255,255,255,0.45)',
      shadow: '#1565a0',
    },
    gold: {
      body: ['#FFD84D', '#F0A500', '#C87800'],
      tab:  ['#FFE680', '#FFC929'],
      shine: 'rgba(255,255,255,0.40)',
      shadow: '#9B5E00',
    },
    green: {
      body: ['#48D597', '#22C678', '#15855A'],
      tab:  ['#6FEDB5', '#35D988'],
      shine: 'rgba(255,255,255,0.35)',
      shadow: '#0E5C3A',
    },
    purple: {
      body: ['#A78BFA', '#7C3AED', '#5B21B6'],
      tab:  ['#C4B5FD', '#8B5CF6'],
      shine: 'rgba(255,255,255,0.35)',
      shadow: '#4C1D95',
    },
    amber: {
      body: ['#FBBF24', '#D97706', '#92400E'],
      tab:  ['#FDE68A', '#F59E0B'],
      shine: 'rgba(255,255,255,0.35)',
      shadow: '#78350F',
    },
    red: {
      body: ['#FF6B6B', '#E53E3E', '#C0392B'],
      tab:  ['#FF9090', '#FF5252'],
      shine: 'rgba(255,255,255,0.35)',
      shadow: '#8B1A1A',
    },
    gray: {
      body: ['#C5CDD8', '#9AAABB', '#7A9AAB'],
      tab:  ['#D8E2EA', '#B0C4D4'],
      shine: 'rgba(255,255,255,0.35)',
      shadow: '#5A7A8A',
    },
  }
  const t = themes[variant] || themes.blue
  const w = size, h = size * 0.85
  const tabW = w * 0.42, tabH = h * 0.115, tabR = 6
  const bodyR = 8
  const bodyY = tabH * 0.65
  const bodyH = h - bodyY

  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
      <defs>
        <linearGradient id={`fg-body-${variant}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={t.body[0]} />
          <stop offset="60%" stopColor={t.body[1]} />
          <stop offset="100%" stopColor={t.body[2]} />
        </linearGradient>
        <linearGradient id={`fg-tab-${variant}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={t.tab[0]} />
          <stop offset="100%" stopColor={t.tab[1]} />
        </linearGradient>
        <filter id={`fg-shadow-${variant}`} x="-8%" y="-4%" width="116%" height="120%">
          <feDropShadow dx="0" dy={size * 0.045} stdDeviation={size * 0.05} floodColor={t.shadow} floodOpacity="0.35" />
        </filter>
      </defs>
      <path
        d={`M4,${bodyY} Q4,${bodyY - tabH} ${4 + tabR},${bodyY - tabH} L${tabW - tabR},${bodyY - tabH} Q${tabW},${bodyY - tabH} ${tabW},${bodyY - tabH + tabR} L${tabW + tabR * 1.5},${bodyY} Z`}
        fill={`url(#fg-tab-${variant})`}
      />
      <rect
        x={0} y={bodyY}
        width={w} height={bodyH}
        rx={bodyR}
        fill={`url(#fg-body-${variant})`}
        filter={`url(#fg-shadow-${variant})`}
      />
      <rect
        x={0} y={bodyY}
        width={w} height={bodyH * 0.45}
        rx={bodyR}
        fill={t.shine}
        style={{ mixBlendMode: 'screen' }}
      />
    </svg>
  )
}

function fmtNum(n: number) { return (n || 0).toLocaleString() }

function StatusBadge({ status, isSupplemental }: { status: MetricStatus, isSupplemental?: boolean }) {
  if (isSupplemental) {
    return (
      <span className="inline-flex items-center gap-1 text-[9px] font-black px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
        <Layers className="w-2.5 h-2.5 text-indigo-600" /> Supplemental Dataset
      </span>
    )
  }

  switch (status) {
    case 'VERIFIED_RULES_ONLY':
      return (
        <span className="inline-flex items-center gap-1 text-[9px] font-black px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
          <CheckCircle2 className="w-2.5 h-2.5 text-emerald-600" /> Verified (Rules Only)
        </span>
      )
    case 'REVIEW_REQUIRED':
      return (
        <span className="inline-flex items-center gap-1 text-[9px] font-black px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
          <AlertTriangle className="w-2.5 h-2.5 text-amber-600" /> Review Required
        </span>
      )
    case 'ZIP_EVIDENCE_PENDING':
      return (
        <span className="inline-flex items-center gap-1 text-[9px] font-black px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200">
          <Clock className="w-2.5 h-2.5 text-purple-600" /> ZIP Evidence Pending
        </span>
      )
    case 'MIGRATION_IN_PROGRESS':
      return (
        <span className="inline-flex items-center gap-1 text-[9px] font-black px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200 animate-pulse">
          <RefreshCw className="w-2.5 h-2.5 text-sky-600 animate-spin" /> Migration In Progress
        </span>
      )
    case 'NO_DATA':
    default:
      return (
        <span className="inline-flex items-center gap-1 text-[9px] font-black px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 border border-slate-200">
          No Data
        </span>
      )
  }
}

export default function DriveExplorer({ facility, initialMonth, onMonthSelect }: DriveExplorerProps) {
  const [selectedMonth,    setSelectedMonth]    = useState<string | null>(initialMonth || null)
  const [selectedDate,     setSelectedDate]     = useState<string | null>(null)
  const [selectedFacility, setSelectedFacility] = useState<string | null>(null)
  const [statusFilter,     setStatusFilter]     = useState<'all' | 'Suspected' | 'Not Suspected'>('all')
  const [selectedPatient,  setSelectedPatient]  = useState<PatientFolder | null>(null)
  const [evidenceMetric,   setEvidenceMetric]   = useState<MonthlyClinicalMetrics | null>(null)

  const [dateList,         setDateList]         = useState<DateItem[]>([])
  const [facilityList,     setFacilityList]     = useState<FacilityItem[]>([])
  const [patientList,      setPatientList]      = useState<PatientFolder[]>([])
  const [totalPatients,    setTotalPatients]    = useState(0)
  const [suspectedCount,   setSuspectedCount]   = useState(0)
  const [notSuspectedCount, setNotSuspectedCount] = useState(0)
  
  const [loading,          setLoading]          = useState(false)
  const [searchQuery,      setSearchQuery]      = useState('')
  const [viewMode,         setViewMode]         = useState<'grid' | 'list'>('grid')
  const [burningFolderId, setBurningFolderId]   = useState<string | null>(null)

  const triggerBurn = (id: string, callback: () => void) => {
    setBurningFolderId(id)
    setTimeout(() => {
      callback()
      setBurningFolderId(null)
    }, 450)
  }

  const months = FACILITY_MONTHS[facility] || FACILITY_MONTHS.AKROSS

  useEffect(() => {
    setSelectedMonth(initialMonth || null)
    setSelectedDate(null)
    setSelectedFacility(null)
    setStatusFilter('all')
    setSelectedPatient(null)
  }, [facility, initialMonth])

  const handleMonthClick = (monthKey: string) => {
    setSelectedMonth(monthKey)
    setSelectedDate(null)
    setSelectedFacility(null)
    setStatusFilter('all')
    setSelectedPatient(null)
    if (onMonthSelect) onMonthSelect(monthKey)
  }

  useEffect(() => {
    if (!selectedMonth) return
    setLoading(true)
    fetch(`/api/v1/patients?facility=${encodeURIComponent(facility)}&month=${encodeURIComponent(selectedMonth)}`)
      .then(res => res.json())
      .then(data => {
        const dates: DateItem[] = data.dates || []
        setDateList(dates)
        setLoading(false)
        if (dates.length === 1) setSelectedDate(dates[0].date)
      })
      .catch(err => {
        console.error('Failed to load dates:', err)
        setLoading(false)
      })
  }, [facility, selectedMonth])

  useEffect(() => {
    if (!selectedDate || !selectedMonth) {
      setFacilityList([])
      return
    }
    setLoading(true)
    fetch(`/api/v1/patients?facility=${encodeURIComponent(facility)}&month=${encodeURIComponent(selectedMonth)}&date=${encodeURIComponent(selectedDate)}`)
      .then(res => res.json())
      .then(data => {
        const facs: FacilityItem[] = data.facilities || []
        setFacilityList(facs)
        setLoading(false)
        if (facs.length > 0) setSelectedFacility(facs[0].facility)
        else setSelectedFacility('MAIN')
      })
      .catch(err => {
        console.error('Failed to load facilities:', err)
        setLoading(false)
      })
  }, [facility, selectedMonth, selectedDate])

  const fetchPatients = useCallback((dateStr: string, facStr: string, filterStr: string, pg: number) => {
    if (!selectedMonth) return
    setLoading(true)
    fetch(
      `/api/v1/patients?facility=${encodeURIComponent(facility)}&month=${encodeURIComponent(selectedMonth)}&date=${encodeURIComponent(dateStr)}&subfacility=${encodeURIComponent(facStr)}&status=${encodeURIComponent(filterStr)}&page=${pg}&limit=300`
    )
      .then(res => res.json())
      .then(data => {
        const batch = data.patients || []
        if (pg === 1) {
          setPatientList(batch)
        } else {
          setPatientList(prev => [...prev, ...batch])
        }
        setTotalPatients(data.total || 0)
        setSuspectedCount(data.suspected_count || 0)
        setNotSuspectedCount(data.not_suspected_count || 0)
        setLoading(false)
      })
      .catch(err => {
        console.error('Failed to load patient folders:', err)
        setLoading(false)
      })
  }, [facility, selectedMonth])

  useEffect(() => {
    if (selectedDate && selectedFacility) {
      fetchPatients(selectedDate, selectedFacility, statusFilter, 1)
    }
  }, [selectedDate, selectedFacility, statusFilter, fetchPatients])

  const filteredPatients = patientList.filter(p => {
    if (!searchQuery.trim()) return true
    const q = searchQuery.toLowerCase()
    return p.patient_id.toLowerCase().includes(q) || p.status.toLowerCase().includes(q)
  })

  return (
    <div className="space-y-6">
      {/* 🛑 STRICT GOVERNANCE & DELETION PROHIBITION BANNER */}
      <div className="rounded-2xl bg-gradient-to-r from-amber-500/15 via-orange-500/10 to-amber-500/15 border-2 border-amber-500/40 p-4 shadow-sm backdrop-blur-md">
        <div className="flex items-center gap-3">
          <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0" />
          <div className="text-xs font-black text-amber-900 leading-relaxed">
            <span className="font-extrabold uppercase tracking-wider text-amber-700 bg-amber-200/60 px-2 py-0.5 rounded-md mr-2">Operational Audit Notice</span>
            Clinical and migration metrics are evidence-based operational views. They do not authorize source-file deletion. All 190,640 Google Drive source assets remain strictly protected.
          </div>
        </div>
      </div>

      {/* COMPACT TYPEWRITER REPORT HEADER */}
      <CompactTypewriterHeader patientId={facility} />

      {/* MAIN EXPLORER CONTAINER */}
      <div className="rounded-3xl bg-white/90 backdrop-blur-xl border border-slate-200/80 shadow-2xl p-6 space-y-6">

        {/* LEVEL 1 — 24-MONTH MASTER DIRECTORY */}
        {!selectedMonth && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-black text-slate-900">Authoritative Screening Directory — {facility}</h3>
                <p className="text-xs font-bold text-slate-400 mt-0.5">
                  Official Jan–Jun 2026 Target: <span className="text-slate-700 font-extrabold">{facility === 'AKROSS' ? fmtNum(CORE_AKROSS_JAN_JUN_TOTAL) : fmtNum(CORE_DAVO_JAN_JUN_TOTAL)}</span> screenings
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-black text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-xl">
                  Gate 1: 167,875 Hash Parity Passed
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {months.map((mf, i) => {
                const metrics = getMonthlyClinicalMetrics(facility, mf.key)
                const hasTarget = metrics.officialScreeningTarget > 0
                const isSupplemental = metrics.isSupplemental

                let folderVariant: 'blue' | 'gold' | 'green' | 'purple' | 'amber' | 'gray' = 'gray'
                if (hasTarget) {
                  if (metrics.metricStatus === 'VERIFIED_RULES_ONLY') folderVariant = 'green'
                  else if (metrics.metricStatus === 'ZIP_EVIDENCE_PENDING') folderVariant = 'purple'
                  else if (metrics.metricStatus === 'REVIEW_REQUIRED') folderVariant = 'amber'
                  else if (metrics.metricStatus === 'MIGRATION_IN_PROGRESS') folderVariant = 'blue'
                }

                return (
                  <motion.div
                    key={mf.key}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.02 }}
                    whileHover={{ scale: 1.03, y: -4 }}
                    className={`relative flex flex-col p-4 rounded-2xl border transition-all text-left ${
                      hasTarget
                        ? 'bg-gradient-to-b from-white to-slate-50/80 border-slate-200/90 shadow-lg shadow-slate-200/50 hover:border-indigo-400/80 hover:shadow-xl'
                        : 'bg-slate-50/40 border-slate-100 opacity-60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 mb-3">
                      <div className="flex items-center gap-3">
                        <MacFolder variant={folderVariant} size={48} />
                        <div>
                          <h4 className="text-sm font-black text-slate-900">{mf.label}</h4>
                          <p className="text-[10px] font-bold text-slate-400">{mf.desc}</p>
                        </div>
                      </div>
                      <StatusBadge status={metrics.metricStatus} isSupplemental={isSupplemental} />
                    </div>

                    {hasTarget ? (
                      <div className="space-y-2 mt-auto pt-2 border-t border-slate-100">
                        <div className="flex items-center justify-between text-xs font-black text-slate-800">
                          <span className="text-slate-500 font-bold">Official Screenings:</span>
                          <span className="text-indigo-600 font-extrabold text-sm">{fmtNum(metrics.officialScreeningTarget)}</span>
                        </div>

                        <div className="text-[10px] font-bold text-slate-500 bg-slate-100/80 px-2.5 py-1.5 rounded-xl space-y-0.5">
                          <div className="flex justify-between">
                            <span>Diagnostic PDFs:</span>
                            <span className="font-extrabold text-slate-700">{fmtNum(metrics.pdfAssetCount)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span>Standalone DICOMs:</span>
                            <span className="font-extrabold text-slate-700">{fmtNum(metrics.standaloneDicomAssetCount)}</span>
                          </div>
                          {metrics.zipMemberDicomCount > 0 && (
                            <div className="flex justify-between text-purple-700 font-extrabold">
                              <span>ZIP Member DICOMs:</span>
                              <span>{fmtNum(metrics.zipMemberDicomCount)}</span>
                            </div>
                          )}
                          {metrics.activeMigrationAssetCount > 0 && (
                            <div className="flex justify-between text-sky-700 font-extrabold">
                              <span>Active Van Assets:</span>
                              <span>{fmtNum(metrics.activeMigrationAssetCount)}</span>
                            </div>
                          )}
                        </div>

                        <div className="pt-2 flex items-center justify-between gap-2">
                          <button
                            onClick={() => handleMonthClick(mf.key)}
                            className="flex-1 py-1.5 px-3 rounded-xl bg-slate-900 hover:bg-indigo-600 text-white text-[11px] font-black transition-all flex items-center justify-center gap-1 shadow-md"
                          >
                            <span>Explore Studies</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => setEvidenceMetric(metrics)}
                            title="View Data Grain & Evidence Specification"
                            className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors"
                          >
                            <Info className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-auto pt-3 text-center">
                        <span className="text-[10px] font-bold text-slate-400 italic">No operational screening batch</span>
                      </div>
                    )}
                  </motion.div>
                )
              })}
            </div>
          </div>
        )}

        {/* LEVEL 2 — DATE DIRECTORIES */}
        {selectedMonth && !selectedDate && (
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <button onClick={() => setSelectedMonth(null)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors">
                <ArrowLeft className="w-3.5 h-3.5" /> Back to Master Directory
              </button>
              <p className="text-xs font-bold text-slate-400">{dateList.length} date directories in {selectedMonth}</p>
            </div>
            {loading ? (
              <div className="py-12 text-center">
                <RefreshCw className="w-6 h-6 text-indigo-600 animate-spin mx-auto mb-2" />
                <p className="text-xs font-bold text-slate-400">Loading Date Directories…</p>
              </div>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-7 gap-3">
                {dateList.map((d) => (
                  <motion.button
                    key={d.date}
                    whileHover={{ scale: 1.06, y: -4 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => triggerBurn(`date_${d.date}`, () => setSelectedDate(d.date))}
                    className="relative flex flex-col items-center pt-3 pb-4 px-2 rounded-2xl hover:bg-amber-50/60 hover:shadow-xl hover:shadow-amber-300/20 transition-all text-center group cursor-pointer overflow-hidden"
                    style={{ background: 'transparent', border: 'none', boxShadow: 'none' }}
                  >
                    {burningFolderId === `date_${d.date}` && <RealisticFireBurnOverlay durationMs={500} />}
                    <div className="relative mb-1.5 transition-transform group-hover:scale-105 group-hover:-translate-y-1">
                      <MacFolder variant="gold" size={60} />
                    </div>
                    <span className="text-[10px] font-black text-slate-800 group-hover:text-amber-700 leading-tight">
                      {formatDateLabel(d.date)}
                    </span>
                    <span className="text-[9px] font-bold text-slate-400 mt-0.5">
                      {fmtNum(d.total_patients)} encounters
                    </span>
                  </motion.button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* LEVEL 3 — SUB-FACILITY DIRECTORIES */}
        {selectedDate && !selectedFacility && (
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <button onClick={() => setSelectedDate(null)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors">
                <ArrowLeft className="w-3.5 h-3.5" /> Back to Dates
              </button>
              <p className="text-xs font-bold text-slate-400">{facilityList.length} sub-facilities in {selectedDate}</p>
            </div>
            {loading ? (
              <div className="py-12 text-center">
                <RefreshCw className="w-6 h-6 text-indigo-600 animate-spin mx-auto mb-2" />
                <p className="text-xs font-bold text-slate-400">Loading Facility Directories…</p>
              </div>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3">
                {facilityList.map((f) => (
                  <motion.button
                    key={f.facility}
                    whileHover={{ scale: 1.06, y: -4 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => triggerBurn(`fac_${f.facility}`, () => setSelectedFacility(f.facility))}
                    className="relative flex flex-col items-center pt-3 pb-4 px-2 rounded-2xl hover:bg-amber-50/60 hover:shadow-xl hover:shadow-amber-300/20 transition-all text-center group cursor-pointer overflow-hidden"
                    style={{ background: 'transparent', border: 'none', boxShadow: 'none' }}
                  >
                    {burningFolderId === `fac_${f.facility}` && <RealisticFireBurnOverlay durationMs={500} />}
                    <div className="relative mb-1.5 transition-transform group-hover:scale-105 group-hover:-translate-y-1">
                      <MacFolder variant="gold" size={60} />
                    </div>
                    <span className="text-[10px] font-black text-slate-800 group-hover:text-amber-700 leading-tight truncate w-full text-center">
                      {f.facility}
                    </span>
                    <span className="text-[9px] font-bold text-slate-400 mt-0.5">
                      {fmtNum(f.total_patients)} encounters
                    </span>
                  </motion.button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* LEVEL 4 — PATIENT STUDY FOLDERS */}
        {selectedDate && selectedFacility && !selectedPatient && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <button onClick={() => setSelectedDate(null)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors">
                  <ArrowLeft className="w-3.5 h-3.5" /> Back to Dates
                </button>
                <p className="text-xs font-bold text-slate-600">
                  {fmtNum(totalPatients)} clinical study folders · showing {fmtNum(searchQuery.trim() ? filteredPatients.length : totalPatients)}
                </p>
              </div>
              <span className="text-xs font-black text-indigo-600 bg-indigo-50 border border-indigo-100 px-3 py-1 rounded-xl self-start sm:self-auto">
                {formatDateLabel(selectedDate)} · {selectedFacility}
              </span>
            </div>

            <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
              <span className="text-xs font-black text-slate-400 flex items-center gap-1 mr-1">
                <Filter className="w-3.5 h-3.5" /> Filter:
              </span>

              <button
                onClick={() => setStatusFilter('all')}
                className={`px-4 py-2 rounded-2xl text-xs font-black transition-all ${
                  statusFilter === 'all'
                    ? 'bg-slate-900 text-white shadow-md shadow-slate-900/20 scale-105'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                All Clinical Studies ({fmtNum(suspectedCount + notSuspectedCount)})
              </button>

              <button
                onClick={() => setStatusFilter('Suspected')}
                className={`flex items-center gap-1.5 px-4 py-2 rounded-2xl text-xs font-black transition-all ${
                  statusFilter === 'Suspected'
                    ? 'bg-gradient-to-r from-red-600 to-rose-600 text-white shadow-lg shadow-red-500/30 scale-105 border-2 border-red-400'
                    : 'bg-red-50 text-red-700 hover:bg-red-100 border border-red-200'
                }`}
              >
                <AlertTriangle className="w-3.5 h-3.5" /> Suspected CXR ({fmtNum(suspectedCount)})
              </button>

              <button
                onClick={() => setStatusFilter('Not Suspected')}
                className={`flex items-center gap-1.5 px-4 py-2 rounded-2xl text-xs font-black transition-all ${
                  statusFilter === 'Not Suspected'
                    ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-lg shadow-emerald-500/30 scale-105 border-2 border-emerald-400'
                    : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200'
                }`}
              >
                <CheckCircle className="w-3.5 h-3.5" /> Normal / Not Suspected ({fmtNum(notSuspectedCount)})
              </button>
            </div>

            {loading ? (
              <div className="py-12 text-center">
                <RefreshCw className="w-6 h-6 text-indigo-600 animate-spin mx-auto mb-2" />
                <p className="text-xs font-bold text-slate-400">Loading Clinical Studies…</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
                {filteredPatients.map((p) => (
                  <motion.div
                    key={p.patient_id}
                    whileHover={{ scale: 1.04, y: -3 }}
                    className="p-3 rounded-2xl bg-slate-50/80 border border-slate-200/80 hover:border-indigo-400 hover:shadow-lg transition-all space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-black text-slate-900 truncate">{p.patient_id}</span>
                      <span className={`text-[9px] font-black px-1.5 py-0.5 rounded-md ${
                        p.status === 'Suspected' ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'
                      }`}>
                        {p.status === 'Suspected' ? 'Suspect' : 'Normal'}
                      </span>
                    </div>

                    <div className="text-[10px] font-bold text-slate-500 space-y-0.5">
                      <div className="flex justify-between">
                        <span>PDF Report:</span>
                        <span className="font-extrabold text-slate-700">{p.pdf_count > 0 ? 'Present' : 'None'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>DICOM Image:</span>
                        <span className="font-extrabold text-slate-700">{p.dcm_count > 0 ? 'Present' : 'None'}</span>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* EVIDENCE & DATA GRAIN MODAL */}
      <AnimatePresence>
        {evidenceMetric && (
          <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-lg w-full p-6 space-y-4 overflow-hidden"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <Database className="w-5 h-5 text-indigo-600" />
                  <h3 className="text-base font-black text-slate-900">{evidenceMetric.facility} — {evidenceMetric.monthLabel} Evidence</h3>
                </div>
                <button
                  onClick={() => setEvidenceMetric(null)}
                  className="p-1 rounded-xl hover:bg-slate-100 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div className="p-3 rounded-2xl bg-indigo-50/60 border border-indigo-100 space-y-1">
                  <p className="font-black text-indigo-950">Authoritative Screening Target: {fmtNum(evidenceMetric.officialScreeningTarget)}</p>
                  <p className="text-[11px] text-indigo-700 font-bold">Source: {evidenceMetric.sourceType}</p>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px] font-bold text-slate-600">
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
                    <p className="text-slate-400 font-normal">PDF Asset Count</p>
                    <p className="text-sm font-black text-slate-900">{fmtNum(evidenceMetric.pdfAssetCount)}</p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
                    <p className="text-slate-400 font-normal">Standalone DICOM Count</p>
                    <p className="text-sm font-black text-slate-900">{fmtNum(evidenceMetric.standaloneDicomAssetCount)}</p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
                    <p className="text-slate-400 font-normal">ZIP Member DICOMs</p>
                    <p className="text-sm font-black text-slate-900">{fmtNum(evidenceMetric.zipMemberDicomCount)}</p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
                    <p className="text-slate-400 font-normal">Hash Verified Assets</p>
                    <p className="text-sm font-black text-slate-900">{fmtNum(evidenceMetric.hashVerifiedAssetCount)}</p>
                  </div>
                </div>

                <div className="p-3 rounded-2xl bg-slate-100/70 border border-slate-200/80 space-y-1 text-[11px]">
                  <p className="font-black text-slate-800">Status: {evidenceMetric.metricStatus}</p>
                  <p className="text-slate-600">{evidenceMetric.statusDescription}</p>
                  <p className="text-[10px] text-slate-400 pt-1 border-t border-slate-200">Evidence Run ID: {evidenceMetric.evidenceRunId}</p>
                </div>
              </div>

              <div className="pt-2">
                <button
                  onClick={() => setEvidenceMetric(null)}
                  className="w-full py-2.5 rounded-2xl bg-slate-900 text-white text-xs font-black hover:bg-slate-800 transition-colors shadow-md"
                >
                  Close Inspector
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  )
}
