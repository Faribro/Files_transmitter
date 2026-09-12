'use client'

import { useEffect, useState, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  X, User, Calendar, Building2, MapPin, Activity, FileText,
  Image as ImageIcon, AlertTriangle, ShieldCheck, CheckCircle2,
  ExternalLink, Eye, ChevronRight, Download, Info, Copy, Check
} from 'lucide-react'
import DicomViewer from './DicomViewer'
import PdfReportViewer from './PdfReportViewer'
import { PatientViewModel, toPatientViewModel } from '@/lib/patientViewModel'

interface PatientDetailModalProps {
  patient?: PatientViewModel | null
  patientId?: string | null
  isOpen?: boolean
  onClose: () => void
}

export default function PatientDetailModal({ patient: propPatient, patientId, isOpen = true, onClose }: PatientDetailModalProps) {
  const [activeViewerTab, setActiveViewerTab] = useState<'details' | 'report' | 'xray'>('details')
  const [patient, setPatient] = useState<PatientViewModel | null>(propPatient || null)
  const [loading, setLoading] = useState(false)
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null)

  const handleCopyLink = useCallback((url: string, e: React.MouseEvent) => {
    e.stopPropagation()
    const fullUrl = url.startsWith('http') ? url : `${window.location.origin}${url}`
    navigator.clipboard.writeText(fullUrl).then(() => {
      setCopiedUrl(url)
      setTimeout(() => setCopiedUrl(null), 2000)
    }).catch(() => {
      // Fallback for older browsers
      const el = document.createElement('textarea')
      el.value = fullUrl
      document.body.appendChild(el)
      el.select()
      document.execCommand('copy')
      document.body.removeChild(el)
      setCopiedUrl(url)
      setTimeout(() => setCopiedUrl(null), 2000)
    })
  }, [])

  useEffect(() => {
    if (propPatient) {
      setPatient(propPatient)
      return
    }
    if (patientId) {
      setLoading(true)
      fetch(`/api/v1/patients/${encodeURIComponent(patientId)}`)
        .then(res => res.json())
        .then(json => {
          setPatient(toPatientViewModel(json))
          setLoading(false)
        })
        .catch(() => {
          setPatient(toPatientViewModel({ patient_id: patientId }))
          setLoading(false)
        })
    }
  }, [propPatient, patientId])

  // Close on Escape key press
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose()
      }
    }
    if (isOpen) {
      document.body.style.overflow = 'hidden'
      window.addEventListener('keydown', handleKeyDown)
    } else {
      document.body.style.overflow = 'unset'
    }
    return () => {
      document.body.style.overflow = 'unset'
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen, onClose])

  if (!isOpen || (!patient && !loading)) return null

  if (loading || !patient) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-md">
        <div className="bg-white rounded-3xl p-8 shadow-2xl flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-xs font-black text-slate-700">Loading Patient Details…</p>
        </div>
      </div>
    )
  }

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-950/70 backdrop-blur-md"
        role="dialog"
        aria-modal="true"
        aria-label={`Clinical Record: ${patient.patientName}`}
        data-testid="patient-detail-modal"
      >
        {/* Backdrop Click */}
        <div className="absolute inset-0" onClick={onClose} />

        {/* Modal Container */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 16 }}
          className="relative bg-white rounded-3xl shadow-2xl border border-slate-200/90 max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden z-10"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-5 border-b border-slate-100 bg-slate-50/50">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-md shadow-indigo-600/30">
                <User className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-black text-slate-900 tracking-tight">{patient.patientName}</h2>
                  <span className={`text-[10px] font-black px-2.5 py-0.5 rounded-full ${
                    patient.isSuspected
                      ? 'bg-red-100 text-red-700 border border-red-200'
                      : 'bg-emerald-100 text-emerald-700 border border-emerald-200'
                  }`}>
                    {patient.xrayResult}
                  </span>
                  {patient.needsReview && (
                    <span className="text-[10px] font-black px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300 flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3 text-amber-600" /> Needs review
                    </span>
                  )}
                </div>
                <p className="text-xs font-bold text-slate-400">
                  ID: <span className="text-slate-700 font-extrabold">{patient.patientId}</span> · {patient.facility}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={onClose}
                className="p-2 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-700 transition-colors"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Navigation Sub-Tabs */}
          <div className="flex items-center gap-2 px-6 py-2.5 border-b border-slate-100 bg-white">
            <button
              onClick={() => setActiveViewerTab('details')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition-all ${
                activeViewerTab === 'details'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Patient Overview
            </button>
            <button
              data-testid="patient-report-button"
              onClick={() => setActiveViewerTab('report')}
              disabled={!patient.hasReport}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-black transition-all ${
                activeViewerTab === 'report'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : patient.hasReport
                  ? 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
                  : 'bg-slate-100 text-slate-400 cursor-not-allowed opacity-60'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Clinical Report</span>
              {patient.hasReport && <span className="w-1.5 h-1.5 rounded-full bg-indigo-400" />}
            </button>
            <button
              data-testid="patient-xray-button"
              onClick={() => setActiveViewerTab('xray')}
              disabled={!patient.hasXray}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-black transition-all ${
                activeViewerTab === 'xray'
                  ? 'bg-cyan-600 text-white shadow-sm'
                  : patient.hasXray
                  ? 'bg-cyan-50 text-cyan-700 hover:bg-cyan-100'
                  : 'bg-slate-100 text-slate-400 cursor-not-allowed opacity-60'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>X-Ray Scan</span>
              {patient.hasXray && <span className="w-1.5 h-1.5 rounded-full bg-cyan-400" />}
            </button>
          </div>

          {/* Modal Body */}
          <div className="overflow-y-auto p-6 space-y-6 flex-1">
            {activeViewerTab === 'details' && (
              <div className="space-y-6">
                {/* SECTION D: DATA QUALITY NOTICE (Shows only when evidence conflicts) */}
                {patient.needsReview && (
                  <div className="p-4 rounded-2xl bg-amber-500/10 border-2 border-amber-500/30 space-y-2">
                    <div className="flex items-center gap-2 text-amber-900 font-black text-sm">
                      <AlertTriangle className="w-4 h-4 text-amber-600" />
                      <span>Data Quality Notice: Needs Review</span>
                    </div>
                    <p className="text-xs font-bold text-amber-800 leading-relaxed">
                      {patient.reviewReason || 'The linked clinical file contains details that do not match this profile. This record has not been changed automatically.'}
                    </p>
                    {patient.conflictDetails && (
                      <div className="mt-2 p-3 rounded-xl bg-white/80 border border-amber-200/80 text-[11px] font-bold text-slate-700 space-y-1">
                        <p><span className="text-slate-400">Sheet Profile:</span> {patient.conflictDetails.sheetPatient} (ID: {patient.conflictDetails.sheetId}, Date: {patient.conflictDetails.sheetDate})</p>
                        {patient.conflictDetails.linkedSourcePatient && (
                          <p><span className="text-slate-400">Linked File Header:</span> {patient.conflictDetails.linkedSourcePatient} (ID: {patient.conflictDetails.linkedSourceId}, Date: {patient.conflictDetails.linkedSourceDate})</p>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* SECTION A: PATIENT DETAILS */}
                <div className="space-y-3">
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-slate-500" /> Patient Details
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
                      <p className="text-[10px] font-bold text-slate-400">Full Name</p>
                      <p className="text-sm font-black text-slate-900 truncate mt-0.5">{patient.patientName}</p>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
                      <p className="text-[10px] font-bold text-slate-400">Patient ID / UID</p>
                      <p className="text-sm font-black text-slate-900 truncate mt-0.5">{patient.patientId}</p>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
                      <p className="text-[10px] font-bold text-slate-400">Age & Gender</p>
                      <p className="text-sm font-black text-slate-900 mt-0.5">{patient.age} Years · {patient.sex}</p>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
                      <p className="text-[10px] font-bold text-slate-400">Screening Date</p>
                      <p className="text-sm font-black text-slate-900 mt-0.5">{patient.screeningDate}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
                      <p className="text-[10px] font-bold text-slate-400">Screening Facility</p>
                      <p className="text-xs font-black text-slate-800 mt-0.5">{patient.facility}</p>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
                      <p className="text-[10px] font-bold text-slate-400">District & Region</p>
                      <p className="text-xs font-black text-slate-800 mt-0.5">{patient.district}, {patient.state}</p>
                    </div>
                  </div>
                </div>

                {/* SECTION B: SCREENING SUMMARY */}
                <div className="space-y-3">
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <Activity className="w-3.5 h-3.5 text-slate-500" /> Screening Summary
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
                      <p className="text-[10px] font-bold text-slate-400">Chest X-Ray Result</p>
                      <p className={`text-xs font-black mt-0.5 ${patient.isSuspected ? 'text-red-700' : 'text-emerald-700'}`}>
                        {patient.xrayResult}
                      </p>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
                      <p className="text-[10px] font-bold text-slate-400">Reported Symptoms</p>
                      <p className="text-xs font-black text-slate-800 mt-0.5">{patient.symptoms}</p>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
                      <p className="text-[10px] font-bold text-slate-400">Previous TB History</p>
                      <p className="text-xs font-black text-slate-800 mt-0.5">{patient.previousTbHistory}</p>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
                      <p className="text-[10px] font-bold text-slate-400">Referral Status</p>
                      <p className="text-xs font-black text-slate-800 mt-0.5">{patient.referralFacility}</p>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
                      <p className="text-[10px] font-bold text-slate-400">TB Diagnosis</p>
                      <p className="text-xs font-black text-slate-800 mt-0.5">{patient.tbDiagnosis}</p>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
                      <p className="text-[10px] font-bold text-slate-400">Treatment / ART Status</p>
                      <p className="text-xs font-black text-slate-800 mt-0.5">{patient.treatmentStatus}</p>
                    </div>
                  </div>
                </div>

                {/* SECTION C: CLINICAL FILES */}
                <div className="space-y-3">
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-slate-500" /> Clinical Files
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Report Card */}
                    <div className="group/report relative p-4 rounded-2xl bg-slate-50 border border-slate-200/80 hover:border-indigo-300/80 hover:bg-indigo-50/30 transition-all flex items-center justify-between">
                      {/* Copy Link Button — appears on hover */}
                      {patient.hasReport && (
                        <button
                          onClick={(e) => handleCopyLink(patient.reportUrl, e)}
                          title={copiedUrl === patient.reportUrl ? 'Copied!' : 'Copy file link'}
                          className="absolute top-2 right-2 opacity-0 group-hover/report:opacity-100 transition-all duration-150 flex items-center gap-1 px-1.5 py-1 rounded-lg text-[10px] font-black shadow-sm
                            hover:scale-105 active:scale-95
                            " style={{
                              background: copiedUrl === patient.reportUrl ? '#d1fae5' : '#e0e7ff',
                              color: copiedUrl === patient.reportUrl ? '#065f46' : '#3730a3',
                              border: `1px solid ${copiedUrl === patient.reportUrl ? '#6ee7b7' : '#a5b4fc'}`,
                            }}
                        >
                          {copiedUrl === patient.reportUrl ? (
                            <><Check className="w-3 h-3" /> Copied!</>
                          ) : (
                            <><Copy className="w-3 h-3" /> Copy Link</>
                          )}
                        </button>
                      )}
                      <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                          patient.hasReport ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-200 text-slate-400'
                        }`}>
                          <FileText className="w-5 h-5" />
                        </div>
                        <div>
                          <p className="text-xs font-black text-slate-900">{patient.reportStatusText}</p>
                          <p className="text-[10px] font-bold text-slate-400 truncate max-w-[140px]">{patient.reportName}</p>
                        </div>
                      </div>
                      {patient.hasReport && (
                        <button
                          onClick={() => setActiveViewerTab('report')}
                          className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black transition-colors shrink-0"
                        >
                          View Report
                        </button>
                      )}
                    </div>

                    {/* DICOM Card */}
                    <div className="group/xray relative p-4 rounded-2xl bg-slate-50 border border-slate-200/80 hover:border-cyan-300/80 hover:bg-cyan-50/30 transition-all flex items-center justify-between">
                      {/* Copy Link Button — appears on hover */}
                      {patient.hasXray && (
                        <button
                          onClick={(e) => handleCopyLink(patient.xrayUrl, e)}
                          title={copiedUrl === patient.xrayUrl ? 'Copied!' : 'Copy file link'}
                          className="absolute top-2 right-2 opacity-0 group-hover/xray:opacity-100 transition-all duration-150 flex items-center gap-1 px-1.5 py-1 rounded-lg text-[10px] font-black shadow-sm
                            hover:scale-105 active:scale-95"
                          style={{
                            background: copiedUrl === patient.xrayUrl ? '#d1fae5' : '#cffafe',
                            color: copiedUrl === patient.xrayUrl ? '#065f46' : '#0e7490',
                            border: `1px solid ${copiedUrl === patient.xrayUrl ? '#6ee7b7' : '#67e8f9'}`,
                          }}
                        >
                          {copiedUrl === patient.xrayUrl ? (
                            <><Check className="w-3 h-3" /> Copied!</>
                          ) : (
                            <><Copy className="w-3 h-3" /> Copy Link</>
                          )}
                        </button>
                      )}
                      <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                          patient.hasXray ? 'bg-cyan-100 text-cyan-700' : 'bg-slate-200 text-slate-400'
                        }`}>
                          <ImageIcon className="w-5 h-5" />
                        </div>
                        <div>
                          <p className="text-xs font-black text-slate-900">{patient.xrayStatusText}</p>
                          <p className="text-[10px] font-bold text-slate-400 truncate max-w-[140px]">{patient.xrayName}</p>
                        </div>
                      </div>
                      {patient.hasXray && (
                        <button
                          onClick={() => setActiveViewerTab('xray')}
                          className="px-3 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-black transition-colors shrink-0"
                        >
                          View X-Ray
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* VIEWER TAB: CLINICAL REPORT */}
            {activeViewerTab === 'report' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <button
                    onClick={() => setActiveViewerTab('details')}
                    className="text-xs font-bold text-indigo-600 hover:underline flex items-center gap-1"
                  >
                    ← Back to Overview
                  </button>
                  <p className="text-xs font-bold text-slate-400">{patient.reportName}</p>
                </div>
                {patient.hasReport ? (
                  <PdfReportViewer fileUrl={patient.reportUrl} filename={patient.reportName} />
                ) : (
                  <div className="py-12 text-center text-slate-400 text-xs font-bold">
                    No clinical PDF report available for this encounter.
                  </div>
                )}
              </div>
            )}

            {/* VIEWER TAB: X-RAY SCAN */}
            {activeViewerTab === 'xray' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <button
                    onClick={() => setActiveViewerTab('details')}
                    className="text-xs font-bold text-cyan-600 hover:underline flex items-center gap-1"
                  >
                    ← Back to Overview
                  </button>
                  <p className="text-xs font-bold text-slate-400">{patient.xrayName}</p>
                </div>
                {patient.hasXray ? (
                  <DicomViewer fileUrl={patient.xrayUrl} filename={patient.xrayName} />
                ) : (
                  <div className="py-12 text-center text-slate-400 text-xs font-bold">
                    No DICOM X-ray image available for this encounter.
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between">
            <p className="text-[11px] font-bold text-slate-400">
              Verified clinical linelist view · Encounters bound to unique beneficiary records.
            </p>
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-black transition-colors"
            >
              Close
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  )
}
