'use client'

import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Folder, FolderOpen, FileText, Image as ImageIcon, Search, ChevronRight,
  HardDrive, Download, ExternalLink, ArrowLeft, RefreshCw, CheckCircle,
  AlertTriangle, LayoutGrid, List, FolderPlus, Upload, Maximize2, Minimize2,
  X, Calendar, Building2, ShieldAlert, ShieldCheck, Flame, Filter, Info,
  Layers, Database, FileCheck, CheckCircle2, Clock, User, Eye
} from 'lucide-react'
import DicomViewer from './DicomViewer'
import PdfReportViewer from './PdfReportViewer'
import RealisticFireBurnOverlay from './RealisticFireBurnOverlay'
import AsciiFireEffect from './AsciiFireEffect'
import CompactTypewriterHeader from './CompactTypewriterHeader'
import RecordCard from './RecordCard'
import PatientDetailModal from './PatientDetailModal'
import RocketOrbitAnimation from './RocketOrbitAnimation'
import {
  getMonthlyClinicalMetrics,
  getAllMonthlyMetrics,
  CORE_JAN_JUN_TOTAL,
  CORE_AKROSS_JAN_JUN_TOTAL,
  CORE_DAVO_JAN_JUN_TOTAL,
  SUPPLEMENTAL_AKROSS_JULY_TARGET
} from '@/lib/authoritativeTargets'
import { MonthlyClinicalMetrics, MetricStatus } from '@/lib/clinicalMetrics'
import { PatientViewModel, toPatientViewModel } from '@/lib/patientViewModel'

// ─── Types ───────────────────────────────────────────────────────────────────

interface PatientFolder {
  patient_id: string
  unique_id?: string
  inmate_name?: string
  patientName?: string
  age?: number | string
  sex?: string
  gender?: string
  record_type?: string
  date: string
  screening_date?: string
  facility: string
  facility_name?: string
  status: 'Suspected' | 'Not Suspected' | string
  chest_xray_result?: string
  xrayResult?: string
  isSuspected?: boolean
  dcm_count: number
  pdf_count: number
  total_size: number
  dcm_url: string
  pdf_url: string
  dcm_name: string
  pdf_name: string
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
  facility: 'AKROSS' | 'DAVO'
  initialMonth?: string
  onMonthSelect?: (month: string) => void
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
      tab: ['#74C8FF', '#4AABF0'],
      shine: 'rgba(255,255,255,0.45)',
      shadow: '#1565a0',
    },
    gold: {
      body: ['#FFD84D', '#F0A500', '#C87800'],
      tab: ['#FFE680', '#FFC929'],
      shine: 'rgba(255,255,255,0.40)',
      shadow: '#9B5E00',
    },
    green: {
      body: ['#48D597', '#22C678', '#15855A'],
      tab: ['#6FEDB5', '#35D988'],
      shine: 'rgba(255,255,255,0.35)',
      shadow: '#0E5C3A',
    },
    purple: {
      body: ['#A78BFA', '#7C3AED', '#5B21B6'],
      tab: ['#C4B5FD', '#8B5CF6'],
      shine: 'rgba(255,255,255,0.35)',
      shadow: '#4C1D95',
    },
    amber: {
      body: ['#FBBF24', '#D97706', '#92400E'],
      tab: ['#FDE68A', '#F59E0B'],
      shine: 'rgba(255,255,255,0.35)',
      shadow: '#78350F',
    },
    red: {
      body: ['#FF6B6B', '#E53E3E', '#C0392B'],
      tab: ['#FF9090', '#FF5252'],
      shine: 'rgba(255,255,255,0.35)',
      shadow: '#8B1A1A',
    },
    gray: {
      body: ['#C5CDD8', '#9AAABB', '#7A9AAB'],
      tab: ['#D8E2EA', '#B0C4D4'],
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
    return null
  }

  switch (status) {
    case 'VERIFIED_RULES_ONLY':
      return null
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
  const [selectedMonth, setSelectedMonth] = useState<string | null>(initialMonth || null)
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const [selectedFacility, setSelectedFacility] = useState<string | null>(null)
  const [statusFilter, setStatusFilter] = useState<'all' | 'Suspected' | 'Not Suspected'>('all')
  const [selectedPatient, setSelectedPatient] = useState<PatientViewModel | null>(null)
  const [evidenceMetric, setEvidenceMetric] = useState<MonthlyClinicalMetrics | null>(null)
  const [downloadingScope, setDownloadingScope] = useState<string | null>(null)

  const handleDirectDownload = (scopeType: 'all' | 'month' | 'date') => {
    setDownloadingScope(scopeType)
    let url = `/api/v1/files/download-batch?facility=${facility}&include_linelist=true`
    if (scopeType === 'month' && selectedMonth) {
      url += `&month=${encodeURIComponent(selectedMonth)}`
    } else if (scopeType === 'date' && selectedDate) {
      url += `&date=${encodeURIComponent(selectedDate)}`
    }

    const link = document.createElement('a')
    link.href = url
    link.download = ''
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)

    setTimeout(() => {
      setDownloadingScope(null)
    }, 4500)
  }

  const [dateList, setDateList] = useState<DateItem[]>([])
  const [facilityList, setFacilityList] = useState<FacilityItem[]>([])
  const [patientList, setPatientList] = useState<PatientFolder[]>([])
  const [totalPatients, setTotalPatients] = useState(0)
  const [suspectedCount, setSuspectedCount] = useState(0)
  const [notSuspectedCount, setNotSuspectedCount] = useState(0)
  const [authCount, setAuthCount] = useState(0)
  const [missingCount, setMissingCount] = useState(0)
  const [staffCount, setStaffCount] = useState(0)
  const [testCount, setTestCount] = useState(0)

  const [loading, setLoading] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [recordTypeFilter, setRecordTypeFilter] = useState<'all' | 'authentic' | 'missing_name' | 'staff' | 'test'>('all')
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('list')
  const [burningFolderId, setBurningFolderId] = useState<string | null>(null)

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
    setRecordTypeFilter('all')
    setSelectedPatient(null)
  }, [facility, initialMonth])

  const handleMonthClick = (monthKey: string) => {
    setSelectedMonth(monthKey)
    setSelectedDate(null)
    setSelectedFacility(null)
    setStatusFilter('all')
    setRecordTypeFilter('all')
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

  const fetchPatients = useCallback((dateStr: string, facStr: string, filterStr: string, rTypeStr: string, pg: number) => {
    if (!selectedMonth) return
    setLoading(true)
    fetch(
      `/api/v1/patients?facility=${encodeURIComponent(facility)}&month=${encodeURIComponent(selectedMonth)}&date=${encodeURIComponent(dateStr)}&subfacility=${encodeURIComponent(facStr)}&status=${encodeURIComponent(filterStr)}&record_type=${encodeURIComponent(rTypeStr)}&page=${pg}&limit=300`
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
        setAuthCount(data.auth_cnt || 0)
        setMissingCount(data.missing_cnt || 0)
        setStaffCount(data.staff_cnt || 0)
        setTestCount(data.test_cnt || 0)
        setLoading(false)
      })
      .catch(err => {
        console.error('Failed to load patient folders:', err)
        setLoading(false)
      })
  }, [facility, selectedMonth])

  useEffect(() => {
    if (selectedDate && selectedFacility) {
      fetchPatients(selectedDate, selectedFacility, statusFilter, recordTypeFilter, 1)
    }
  }, [selectedDate, selectedFacility, statusFilter, recordTypeFilter, fetchPatients])

  const filteredPatients = useMemo<PatientFolder[]>(() => {
    return patientList.filter((p: PatientFolder) => {
      if (!searchQuery.trim()) return true
      const q = searchQuery.toLowerCase()
      const pid = (p.patient_id || p.unique_id || '').toLowerCase()
      const pname = (p.inmate_name || p.patientName || '').toLowerCase()
      const pstat = (p.status || '').toLowerCase()
      return pid.includes(q) || pname.includes(q) || pstat.includes(q)
    })
  }, [patientList, searchQuery])

  const patientViewModels = useMemo<PatientViewModel[]>(() => {
    return filteredPatients.map((p: PatientFolder) => toPatientViewModel(p))
  }, [filteredPatients])

  return (
    <div className="space-y-6">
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

              {/* ENCIRCLED ACTION: DIRECT INSTANT DOWNLOAD ALL FILES WITH USER'S ROCKET ORBIT */}
              <button
                type="button"
                id="download-all-files-btn"
                onClick={() => handleDirectDownload('all')}
                disabled={downloadingScope === 'all'}
                className="group relative inline-flex items-center gap-3 px-4 py-2 rounded-2xl bg-transparent hover:bg-slate-100/80 text-slate-800 hover:text-sky-600 font-black text-sm border border-slate-200/90 hover:border-slate-300 shadow-none hover:shadow-sm transition-all transform hover:-translate-y-0.5 active:translate-y-0 cursor-pointer self-start sm:self-auto disabled:opacity-75"
                title="Download all systematic clinical records and studies directly at wire speed"
              >
                {/* Animated Rocket orbiting the Luminous White Moon */}
                <RocketOrbitAnimation size="sm" speed={downloadingScope === 'all' ? 'turbo' : 'normal'} isActive={true} />

                <span className="tracking-tight font-extrabold text-slate-800 group-hover:text-sky-600 transition-colors">
                  {downloadingScope === 'all' ? 'Streaming All Files…' : 'Download All Files'}
                </span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
              {months.map((mf, i) => {
                const metrics = getMonthlyClinicalMetrics(facility, mf.key)
                const hasTarget = metrics.officialScreeningTarget > 0
                const totalFilesCount = metrics.pdfAssetCount + metrics.standaloneDicomAssetCount

                return (
                  <motion.div
                    key={mf.key}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.02 }}
                    role="button"
                    tabIndex={hasTarget ? 0 : -1}
                    aria-label={`Open ${mf.label} Directory`}
                    onKeyDown={(e) => {
                      if (hasTarget && (e.key === 'Enter' || e.key === ' ')) {
                        e.preventDefault()
                        handleMonthClick(mf.key)
                      }
                    }}
                    onClick={() => {
                      if (hasTarget) handleMonthClick(mf.key)
                    }}
                    className={`relative flex flex-col text-left group select-none ${
                      hasTarget
                        ? 'cursor-pointer transform hover:-translate-y-1 hover:scale-[1.02] active:scale-[0.98] transition-transform duration-150'
                        : 'opacity-50 cursor-not-allowed pointer-events-none'
                    }`}
                  >
                    {/* FOLDER TOP TAB */}
                    <div className="flex items-end justify-between px-1.5">
                      <div
                        onClick={() => { if (hasTarget) handleMonthClick(mf.key) }}
                        className={`px-4 py-2 rounded-t-xl text-xs font-black tracking-tight border-t border-x flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer ${
                        hasTarget
                          ? 'bg-gradient-to-r from-sky-500 to-blue-600 text-white border-sky-400 shadow-sky-900/15'
                          : 'bg-slate-300 text-slate-600 border-slate-300'
                      }`}>
                        <Folder className="w-3.5 h-3.5 fill-white/20" />
                        <span>{mf.label}</span>
                      </div>
                      {hasTarget && (
                        <div className="pb-1 flex items-center gap-1" onClick={(e) => { e.stopPropagation(); setEvidenceMetric(metrics); }}>
                          <StatusBadge status={metrics.metricStatus} />
                          <button
                            type="button"
                            title="View Data Grain & Evidence Specification"
                            className="p-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors"
                          >
                            <Info className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    {/* FOLDER MAIN BODY (ALL DYNAMIC TEXT INSIDE) */}
                    <div
                      onClick={() => { if (hasTarget) handleMonthClick(mf.key) }}
                      className={`relative rounded-2xl rounded-tl-none p-4 border-2 shadow-xl space-y-3 cursor-pointer ${
                      hasTarget
                        ? 'bg-gradient-to-b from-sky-50/95 via-white to-blue-50/40 border-sky-400/60 shadow-sky-500/10 group-hover:border-sky-500 group-hover:shadow-2xl group-hover:shadow-sky-500/20'
                        : 'bg-slate-100/60 border-slate-200 shadow-sm'
                    }`}>
                      {hasTarget ? (
                        <>
                          {/* HERO METRIC: TOTAL FILES (PDF + DCM) */}
                          <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-sky-500/10 border border-sky-500/25 text-sky-950 transition-colors">
                            <div className="flex items-center gap-2">
                              <Layers className="w-4 h-4 text-sky-600" />
                              <div>
                                <div className="text-xs font-black tracking-tight">Total Files</div>
                                <div className="text-[9px] font-bold text-sky-700/80 uppercase tracking-wider">PDF + DCM</div>
                              </div>
                            </div>
                            <span className="text-base font-black font-mono tracking-tight text-slate-900">
                              {fmtNum(totalFilesCount)}
                            </span>
                          </div>

                          {/* OFFICIAL SCREENINGS */}
                          <div className="flex items-center justify-between px-1 text-xs font-black text-slate-800">
                            <span className="text-slate-500 font-bold">Official Screenings:</span>
                            <span className="text-sky-700 font-extrabold text-sm font-mono">
                              {fmtNum(metrics.officialScreeningTarget)}
                            </span>
                          </div>

                          {/* ASSET BREAKDOWN: PDF & DCM */}
                          <div className="text-[11px] font-bold text-slate-600 bg-slate-100/80 px-3 py-2 rounded-xl space-y-1.5 border border-slate-200/60">
                            <div className="flex justify-between items-center">
                              <span className="text-slate-500">PDF:</span>
                              <span className="font-black text-slate-800 font-mono">{fmtNum(metrics.pdfAssetCount)}</span>
                            </div>
                            <div className="flex justify-between items-center">
                              <span className="text-slate-500">DCM:</span>
                              <span className="font-black text-slate-800 font-mono">{fmtNum(metrics.standaloneDicomAssetCount)}</span>
                            </div>
                            {metrics.zipMemberDicomCount > 0 && (
                              <div className="flex justify-between text-indigo-700 font-extrabold">
                                <span>ZIP Member DCM:</span>
                                <span className="font-mono">{fmtNum(metrics.zipMemberDicomCount)}</span>
                              </div>
                            )}
                          </div>
                        </>
                      ) : (
                        <div className="py-6 text-center space-y-1">
                          <p className="text-xs font-black text-slate-400">{mf.label}</p>
                          <p className="text-[10px] font-bold text-slate-400 italic">No operational screening batch</p>
                        </div>
                      )}
                    </div>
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
              <div className="flex items-center gap-3">
                <p className="text-xs font-bold text-slate-400 hidden sm:block">{dateList.length} date directories in {selectedMonth}</p>
                <button
                  type="button"
                  onClick={() => handleDirectDownload('month')}
                  disabled={downloadingScope === 'month'}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-transparent hover:bg-slate-100 text-slate-800 hover:text-sky-600 font-bold text-xs border border-slate-200 shadow-none transition-all cursor-pointer disabled:opacity-75"
                >
                  <RocketOrbitAnimation size="xs" speed={downloadingScope === 'month' ? 'turbo' : 'normal'} isActive={true} />
                  <span>{downloadingScope === 'month' ? 'Streaming Month…' : 'Download Month Archive'}</span>
                </button>
              </div>
            </div>
            {loading ? (
              <div className="py-12 text-center">
                <RefreshCw className="w-6 h-6 text-indigo-600 animate-spin mx-auto mb-2" />
                <p className="text-xs font-bold text-slate-400">Loading Date Directories…</p>
              </div>
            ) : dateList.length === 0 ? (
              <div className="py-12 text-center rounded-2xl bg-slate-50 border border-slate-200">
                <Folder className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                <p className="text-sm font-bold text-slate-700">No date directories found for {selectedMonth}</p>
                <p className="text-xs text-slate-400 mt-1">This operational batch has no uploaded screening sessions in the database.</p>
                <button
                  onClick={() => setSelectedMonth(null)}
                  className="mt-4 px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-bold hover:bg-slate-800 transition-colors inline-flex items-center gap-1.5"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Return to Master Directory
                </button>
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
            {/* LEVEL 4 HEADER */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <button onClick={() => setSelectedDate(null)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors">
                  <ArrowLeft className="w-3.5 h-3.5" /> Back to Dates
                </button>
                <p className="text-xs font-bold text-slate-600">
                  {fmtNum(totalPatients)} clinical study folders · showing {fmtNum(searchQuery.trim() ? filteredPatients.length : totalPatients)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-black text-sky-700 bg-sky-50 border border-sky-100 px-3 py-1 rounded-xl self-start sm:self-auto">
                  {formatDateLabel(selectedDate)} · {selectedFacility}
                </span>
                <button
                  type="button"
                  onClick={() => handleDirectDownload('date')}
                  disabled={downloadingScope === 'date'}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-transparent hover:bg-slate-100 text-slate-800 hover:text-sky-600 font-bold text-xs border border-slate-200 transition-all cursor-pointer disabled:opacity-75"
                >
                  <RocketOrbitAnimation size="xs" speed={downloadingScope === 'date' ? 'turbo' : 'normal'} isActive={true} />
                  <span>{downloadingScope === 'date' ? 'Streaming Date…' : 'Download Date Batch'}</span>
                </button>
              </div>
            </div>

            {/* SEARCH & FILTERS CONTROLS */}
            <div className="space-y-2.5 pt-1">
              <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
                {/* Search input */}
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search beneficiary by name or ID (e.g. AK04GWL00050105)..."
                    className="w-full pl-9 pr-8 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-all"
                  />
                  {searchQuery && (
                    <button
                      onClick={() => setSearchQuery('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded-full hover:bg-slate-200 text-slate-400 hover:text-slate-600"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Filter Pills & View Switcher */}
                <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0">
                  <span className="text-xs font-black text-slate-400 flex items-center gap-1 shrink-0">
                    <Filter className="w-3.5 h-3.5" />
                  </span>

                  <button
                    onClick={() => setStatusFilter('all')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all shrink-0 ${
                      statusFilter === 'all'
                        ? 'bg-slate-900 text-white shadow-md shadow-slate-900/20'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    All ({fmtNum(suspectedCount + notSuspectedCount)})
                  </button>

                  <button
                    onClick={() => setStatusFilter('Suspected')}
                    className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-black transition-all shrink-0 ${
                      statusFilter === 'Suspected'
                        ? 'bg-gradient-to-r from-red-600 to-rose-600 text-white shadow-md shadow-red-500/30 border border-red-400'
                        : 'bg-red-50 text-red-700 hover:bg-red-100 border border-red-200'
                    }`}
                  >
                    <AlertTriangle className="w-3.5 h-3.5" /> Suspected Tb Case ({fmtNum(suspectedCount)})
                  </button>

                  <button
                    onClick={() => setStatusFilter('Not Suspected')}
                    className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-black transition-all shrink-0 ${
                      statusFilter === 'Not Suspected'
                        ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md shadow-emerald-500/30 border border-emerald-400'
                        : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200'
                    }`}
                  >
                    <CheckCircle className="w-3.5 h-3.5" /> Normal ({fmtNum(notSuspectedCount)})
                  </button>

                  <div className="h-5 w-[1px] bg-slate-200 mx-1 shrink-0 hidden sm:block" />

                  {/* View Mode Switcher */}
                  <div className="flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200 shrink-0">
                    <button
                      onClick={() => setViewMode('list')}
                      title="List View"
                      className={`p-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1 ${
                        viewMode === 'list'
                          ? 'bg-white text-sky-700 shadow-sm'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      <List className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">List</span>
                    </button>
                    <button
                      onClick={() => setViewMode('grid')}
                      title="Card View"
                      className={`p-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1 ${
                        viewMode === 'grid'
                          ? 'bg-white text-sky-700 shadow-sm'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      <LayoutGrid className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Cards</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Classification Segmented Tabs */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-t border-slate-100 pt-2.5">
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider shrink-0 mr-1 flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-indigo-500" /> Cohort:
                </span>

                <button
                  onClick={() => setRecordTypeFilter('all')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all shrink-0 ${
                    recordTypeFilter === 'all'
                      ? 'bg-slate-900 text-white shadow-xs font-black'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  All Studies
                </button>

                <button
                  onClick={() => setRecordTypeFilter('authentic')}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold transition-all shrink-0 ${
                    recordTypeFilter === 'authentic'
                      ? 'bg-emerald-600 text-white shadow-xs font-black'
                      : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200/80'
                  }`}
                >
                  <ShieldCheck className="w-3 h-3" /> Verified Inmates ({fmtNum(authCount)})
                </button>

                <button
                  onClick={() => setRecordTypeFilter('missing_name')}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold transition-all shrink-0 ${
                    recordTypeFilter === 'missing_name'
                      ? 'bg-amber-600 text-white shadow-xs font-black'
                      : 'bg-amber-50 text-amber-700 hover:bg-amber-100 border border-amber-200/80'
                  }`}
                >
                  <AlertTriangle className="w-3 h-3" /> Unresolved Names ({fmtNum(missingCount)})
                </button>

                {staffCount > 0 && (
                  <button
                    onClick={() => setRecordTypeFilter('staff')}
                    className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold transition-all shrink-0 ${
                      recordTypeFilter === 'staff'
                        ? 'bg-purple-600 text-white shadow-xs font-black'
                        : 'bg-purple-50 text-purple-700 hover:bg-purple-100 border border-purple-200/80'
                    }`}
                  >
                    <User className="w-3 h-3" /> Staff ({fmtNum(staffCount)})
                  </button>
                )}

                {testCount > 0 && (
                  <button
                    onClick={() => setRecordTypeFilter('test')}
                    className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold transition-all shrink-0 ${
                      recordTypeFilter === 'test'
                        ? 'bg-rose-600 text-white shadow-xs font-black'
                        : 'bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200/80'
                    }`}
                  >
                    <AlertTriangle className="w-3 h-3" /> Test/Excluded ({fmtNum(testCount)})
                  </button>
                )}
              </div>
            </div>

            {loading ? (
              <div className="py-16 text-center space-y-3">
                <RefreshCw className="w-8 h-8 text-sky-600 animate-spin mx-auto" />
                <p className="text-xs font-bold text-slate-500">Loading Clinical Studies…</p>
              </div>
            ) : filteredPatients.length === 0 ? (
              <div className="py-16 text-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/50 space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                  <Search className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="text-sm font-black text-slate-800">No Inmate Records Found</h4>
                  <p className="text-xs font-bold text-slate-400 mt-0.5">
                    No studies match the current search or status filter.
                  </p>
                </div>
                {(searchQuery || statusFilter !== 'all' || recordTypeFilter !== 'all') && (
                  <button
                    onClick={() => { setSearchQuery(''); setStatusFilter('all'); setRecordTypeFilter('all'); }}
                    className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-black hover:bg-slate-800 transition-colors"
                  >
                    Reset Filters
                  </button>
                )}
              </div>
            ) : viewMode === 'list' ? (
              <div className="rounded-2xl border border-slate-200/90 overflow-hidden shadow-sm bg-white">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50/90 border-b border-slate-200 text-slate-500 text-[11px] font-black uppercase tracking-wider select-none">
                        <th className="py-3.5 px-4">Beneficiary / Inmate</th>
                        <th className="py-3.5 px-4">Demographics</th>
                        <th className="py-3.5 px-4">Screening Date</th>
                        <th className="py-3.5 px-4">AI CXR Diagnosis</th>
                        <th className="py-3.5 px-4">Files</th>
                        <th className="py-3.5 px-4 text-right">View / Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {patientViewModels.map((patientVm: PatientViewModel) => (
                        <tr
                          key={patientVm.patientId}
                          onClick={() => window.open(`/patient/${encodeURIComponent(patientVm.patientId)}`, '_blank')}
                          className="group hover:bg-sky-50/40 transition-colors cursor-pointer"
                        >
                          {/* Beneficiary Details */}
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-3">
                              <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 shadow-sm ${
                                patientVm.isSuspected 
                                  ? 'bg-red-100 text-red-700 border border-red-200' 
                                  : 'bg-sky-100 text-sky-700 border border-sky-200'
                              }`}>
                                <User className="w-4 h-4" />
                              </div>
                              <div className="min-w-0">
                                <div className="text-xs font-black text-slate-900 group-hover:text-sky-700 transition-colors truncate max-w-xs sm:max-w-sm flex items-center gap-2">
                                  <span>{patientVm.patientName}</span>
                                  {patientVm.recordType === 'staff' && (
                                    <span className="text-[9px] font-black px-1.5 py-0.2 rounded bg-purple-100 text-purple-800 border border-purple-200">
                                      Staff
                                    </span>
                                  )}
                                  {patientVm.recordType === 'missing_name' && (
                                    <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 border border-amber-200">
                                      Scan Only
                                    </span>
                                  )}
                                  {(patientVm.recordType === 'test' || patientVm.recordType === 'ocr_garbage') && (
                                    <span className="text-[9px] font-black px-1.5 py-0.2 rounded bg-rose-100 text-rose-800 border border-rose-200">
                                      Test / Excluded
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-1.5 mt-0.5">
                                  <span className="font-mono text-[10px] font-bold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200/80">
                                    ID: {patientVm.patientId}
                                  </span>
                                  {patientVm.needsReview && (
                                    <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300 flex items-center gap-0.5">
                                      <AlertTriangle className="w-2.5 h-2.5 text-amber-600" /> Review
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </td>

                          {/* Demographics */}
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <div className="text-xs font-black text-slate-800">
                              {patientVm.age} Yrs
                            </div>
                            <div className="text-[10px] font-bold text-slate-400">
                              {patientVm.sex}
                            </div>
                          </td>

                          {/* Screening Date */}
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <div className="flex items-center gap-1 text-xs font-bold text-slate-700">
                              <Calendar className="w-3.5 h-3.5 text-slate-400" />
                              <span>{patientVm.screeningDate}</span>
                            </div>
                            <div className="text-[10px] font-bold text-slate-400 mt-0.5">
                              {selectedFacility}
                            </div>
                          </td>

                          {/* AI CXR Result */}
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-black ${
                              patientVm.isSuspected
                                ? 'bg-red-100 text-red-700 border border-red-200'
                                : 'bg-emerald-100 text-emerald-700 border border-emerald-200'
                            }`}>
                              {patientVm.isSuspected ? (
                                <>
                                  <AlertTriangle className="w-3.5 h-3.5 text-red-600" />
                                  <span>Suspected Tb Case</span>
                                </>
                              ) : (
                                <>
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                  <span>Normal</span>
                                </>
                              )}
                            </span>
                          </td>

                          {/* Diagnostic Files */}
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <div className="flex items-center gap-1.5">
                              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black ${
                                patientVm.hasReport 
                                  ? 'bg-sky-50 text-sky-700 border border-sky-200' 
                                  : 'bg-slate-100 text-slate-400'
                              }`}>
                                <FileText className="w-3 h-3 text-sky-600" />
                                PDF
                              </span>
                              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black ${
                                patientVm.hasXray 
                                ? 'bg-blue-50 text-blue-700 border border-blue-200' 
                                : 'bg-slate-100 text-slate-400'
                              }`}>
                                <ImageIcon className="w-3 h-3 text-blue-600" />
                                DCM
                              </span>
                            </div>
                          </td>

                          {/* Action / View */}
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <div className="flex items-center justify-end">
                              <a
                                href={`/patient/${encodeURIComponent(patientVm.patientId)}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                title="Open Standalone Clinical Study Viewer"
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-600 text-white font-bold text-xs transition-all shadow-sm shadow-sky-500/20 hover:shadow-md hover:shadow-sky-500/30 group/btn"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>View</span>
                                <ExternalLink className="w-3 h-3 text-sky-100 group-hover/btn:translate-x-0.5 transition-transform" />
                              </a>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {patientViewModels.map((patientVm: PatientViewModel) => (
                  <RecordCard
                    key={patientVm.patientId}
                    patient={patientVm}
                    onClick={() => window.open(`/patient/${encodeURIComponent(patientVm.patientId)}`, '_blank')}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* PATIENT DETAIL MODAL */}
      {selectedPatient && (
        <PatientDetailModal
          patient={selectedPatient}
          isOpen={Boolean(selectedPatient)}
          onClose={() => setSelectedPatient(null)}
        />
      )}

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
