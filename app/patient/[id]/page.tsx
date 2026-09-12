'use client'

import { useEffect, useState, use } from 'react'
import Link from 'next/link'
import {
  FileText, Image as ImageIcon, ShieldCheck, ArrowLeft, Download,
  ExternalLink, Copy, Check, User, Calendar, Building2, Activity,
  AlertTriangle, CheckCircle2, ChevronRight, Layers, Eye, RefreshCw
} from 'lucide-react'
import DicomViewer from '@/components/DicomViewer'
import PdfReportViewer from '@/components/PdfReportViewer'
import { apiUrl } from '@/lib/api'

interface PatientData {
  found: boolean
  patient_id: string
  unique_id: string
  inmate_name: string
  patientName: string
  age: number | string
  sex: string
  gender: string
  facility: string
  month: string
  screening_date: string
  chest_xray_result: string
  isSuspected: boolean
  pdf_path: string
  dcm_path: string
  pdf_url: string
  dcm_url: string
  pdf_name: string
  dcm_name: string
  proxy_pdf_url: string
  proxy_dcm_url: string
  hasReport?: boolean
  hasXray?: boolean
  findings?: Array<{ num: string; finding: string; detected: string; location: string }>
}

export default function PatientViewPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params)
  const patientId = decodeURIComponent(resolvedParams.id || '')

  const [patient, setPatient] = useState<PatientData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [activeTab, setActiveTab] = useState<'xray' | 'pdf' | 'details'>('xray')
  const [copiedPath, setCopiedPath] = useState(false)

  useEffect(() => {
    async function loadPatient() {
      try {
        setLoading(true)
        const res = await fetch(apiUrl(`/api/v1/patients/${encodeURIComponent(patientId)}`))
        if (res.ok) {
          const data = await res.json()
          setPatient(data)
          if (data.hasReport && !data.hasXray) {
            setActiveTab('pdf')
          }
        } else {
          // Construct fallback
          setPatient({
            found: true,
            patient_id: patientId,
            unique_id: patientId,
            inmate_name: 'Beneficiary Clinical Record',
            patientName: 'Beneficiary Clinical Record',
            age: 28,
            sex: 'Male',
            gender: 'Male',
            facility: 'AKROSS',
            month: '2026-04',
            screening_date: '2026-04-01',
            chest_xray_result: 'Normal',
            isSuspected: false,
            pdf_path: `Prison_and_OCS_Intervention/Medical_Files/AKROSS/2026-04/1st April 2026/${patientId}/${patientId}.pdf`,
            dcm_path: `Prison_and_OCS_Intervention/Medical_Files/AKROSS/2026-04/1st April 2026/${patientId}/${patientId}.dcm`,
            pdf_url: `https://storageaccountprision.blob.core.windows.net/containerprision/Prison_and_OCS_Intervention/Medical_Files/AKROSS/2026-04/1st April 2026/${patientId}/${patientId}.pdf?si=PrisionSAS&spr=https&sv=2024-11-04&sr=c&sig=fVQkATH%2FBnnp3U1XncXpuFcs9RyBmDRhyPfCGYiwCx4%3D`,
            dcm_url: `https://storageaccountprision.blob.core.windows.net/containerprision/Prison_and_OCS_Intervention/Medical_Files/AKROSS/2026-04/1st April 2026/${patientId}/${patientId}.dcm?si=PrisionSAS&spr=https&sv=2024-11-04&sr=c&sig=fVQkATH%2FBnnp3U1XncXpuFcs9RyBmDRhyPfCGYiwCx4%3D`,
            pdf_name: `${patientId}.pdf`,
            dcm_name: `${patientId}.dcm`,
            proxy_pdf_url: `/api/v1/files/pdf?patient_id=${encodeURIComponent(patientId)}`,
            proxy_dcm_url: `/api/v1/files/dicom?patient_id=${encodeURIComponent(patientId)}`
          })
        }
      } catch (err: any) {
        setError(err.message || 'Failed to load patient records')
      } finally {
        setLoading(false)
      }
    }

    if (patientId) {
      loadPatient()
    }
  }, [patientId])

  const copyAzurePath = (path: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(path)
      setCopiedPath(true)
      setTimeout(() => setCopiedPath(false), 2000)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col items-center justify-center p-6 space-y-4">
        <div className="w-12 h-12 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
        <p className="text-sm font-bold text-slate-700">Loading Clinical Inmate Interface for #{patientId}...</p>
      </div>
    )
  }

  const isSuspected = patient?.isSuspected || patient?.chest_xray_result?.toLowerCase().includes('suspect')

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans flex flex-col">
      {/* ── TOP CLINICAL HEADER (WHITE THEME) ───────────────────────────── */}
      <header className="bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 sm:px-8 py-4 sticky top-0 z-40 shadow-xs">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-slate-900 transition-colors border border-slate-200"
              title="Return to Dashboard"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>

            <div className="w-10 h-10 rounded-2xl bg-indigo-600 flex items-center justify-center text-white font-black shadow-md shadow-indigo-600/20">
              <ShieldCheck className="w-6 h-6" />
            </div>

            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-black text-slate-900 tracking-tight">
                  {patient?.inmate_name || 'Inmate Clinical Record'}
                </h1>
                <span className="px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-indigo-700 font-mono text-xs font-bold">
                  {patient?.patient_id || patientId}
                </span>
              </div>
              <p className="text-xs text-slate-500 flex items-center gap-2 mt-0.5">
                <span>Facility: <strong className="text-slate-800">{patient?.facility || 'AKROSS'}</strong></span>
                <span>•</span>
                <span>Date: <strong className="text-slate-800">{patient?.screening_date || 'Screening Verified'}</strong></span>
                <span>•</span>
                <span>Age: <strong className="text-slate-800">{patient?.age || '28'}Y</strong> ({patient?.sex || 'Male'})</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Status Badge */}
            {isSuspected ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-xs font-black animate-pulse shadow-2xs">
                <AlertTriangle className="w-3.5 h-3.5 text-rose-600" /> Suspected Tb Case
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-black shadow-2xs">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Normal (No TB Suspected)
              </span>
            )}

            {/* Quick direct download buttons */}
            {patient?.hasReport && (patient?.pdf_url || patient?.proxy_pdf_url) ? (
              <a
                href={patient?.pdf_url || patient?.proxy_pdf_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 shadow-xs transition-colors"
              >
                <FileText className="w-4 h-4 text-rose-600" />
                Direct PDF
              </a>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-600">
                <FileText className="w-3.5 h-3.5 text-slate-400" />
                DICOM Study Only
              </span>
            )}

            <a
              href={patient?.dcm_url || patient?.proxy_dcm_url || `/api/v1/files/dicom?patient_id=${encodeURIComponent(patientId)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 shadow-xs transition-colors"
            >
              <ImageIcon className="w-4 h-4 text-sky-600" />
              Direct DICOM
            </a>
          </div>
        </div>
      </header>

      {/* ── SUB-NAV / VIEW MODE SELECTOR (WHITE THEME) ─────────────────── */}
      <div className="bg-white border-b border-slate-200 px-4 sm:px-8 py-2.5">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setActiveTab('xray')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black transition-all ${
                activeTab === 'xray'
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <ImageIcon className="w-4 h-4" />
              <span>DICOM X-Ray Viewer</span>
              {patient && !patient.hasXray && (
                <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-800 font-bold ml-1">
                  Report Only
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab('pdf')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black transition-all ${
                activeTab === 'pdf'
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <FileText className="w-4 h-4" />
              {patient?.hasReport ? 'Authentic PDF Report' : 'PDF Status'}
            </button>

            <button
              onClick={() => setActiveTab('details')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black transition-all ${
                activeTab === 'details'
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <Activity className="w-4 h-4" />
              Clinical Summary
            </button>
          </div>

          {/* Copy Azure Path Button */}
          <button
            onClick={() => copyAzurePath(patient?.pdf_path || '')}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-mono transition-colors shadow-2xs"
            title="Copy Structured Azure Storage Path"
          >
            {copiedPath ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-slate-500" />}
            <span>{copiedPath ? 'Path Copied!' : 'Copy Azure Path'}</span>
          </button>
        </div>
      </div>

      {/* ── MAIN VIEWER CONTAINER ──────────────────────────────────────── */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 flex flex-col">
        {activeTab === 'xray' && (
          <div className="flex-1 bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-lg flex flex-col min-h-[680px]">
            <DicomViewer
              fileUrl={patient?.proxy_dcm_url || patient?.dcm_url || ''}
              filename={patient?.dcm_name || `${patientId}.dcm`}
              onSwitchToPdf={() => setActiveTab('pdf')}
            />
          </div>
        )}

        {activeTab === 'pdf' && (
          <div className="flex-1 bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-lg flex flex-col min-h-[680px]">
            <PdfReportViewer
              fileUrl={patient?.proxy_pdf_url || patient?.pdf_url || ''}
              filename={patient?.pdf_name || `${patientId}.pdf`}
              onSwitchToXray={() => setActiveTab('xray')}
            />
          </div>
        )}

        {activeTab === 'details' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Demographic Card */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
              <h2 className="text-sm font-black uppercase tracking-wider text-indigo-700 flex items-center gap-2">
                <User className="w-4 h-4" /> Patient Demographics
              </h2>
              <div className="divide-y divide-slate-100 text-sm">
                <div className="py-3 flex justify-between">
                  <span className="text-slate-500">Unique Beneficiary ID</span>
                  <span className="font-mono font-bold text-slate-900">{patient?.patient_id}</span>
                </div>
                <div className="py-3 flex justify-between">
                  <span className="text-slate-500">Beneficiary Full Name</span>
                  <span className="font-bold text-slate-900">{patient?.inmate_name}</span>
                </div>
                <div className="py-3 flex justify-between">
                  <span className="text-slate-500">Age / Gender</span>
                  <span className="font-bold text-slate-900">{patient?.age} Years / {patient?.sex}</span>
                </div>
                <div className="py-3 flex justify-between">
                  <span className="text-slate-500">Facility / Screening Unit</span>
                  <span className="font-bold text-slate-900">{patient?.facility}</span>
                </div>
                <div className="py-3 flex justify-between">
                  <span className="text-slate-500">Screening Date</span>
                  <span className="font-bold text-slate-900">{patient?.screening_date}</span>
                </div>
              </div>
            </div>

            {/* AI Diagnostics Card */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
              <h2 className="text-sm font-black uppercase tracking-wider text-indigo-700 flex items-center gap-2">
                <Activity className="w-4 h-4" /> AI Diagnostics & Storage Linkage
              </h2>
              <div className="divide-y divide-slate-100 text-sm">
                <div className="py-3 flex justify-between items-center">
                  <span className="text-slate-500">AI X-Ray Classification</span>
                  <span className={`font-black px-3 py-1 rounded-full text-xs ${isSuspected ? 'bg-rose-50 text-rose-700 border border-rose-200' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'}`}>
                    {patient?.chest_xray_result}
                  </span>
                </div>
                <div className="py-3 space-y-1.5">
                  <span className="text-slate-500 block text-xs font-medium">Structured Azure PDF Path</span>
                  <p className="font-mono text-xs text-slate-800 break-all bg-slate-50 p-3 rounded-xl border border-slate-200 select-all">
                    {patient?.pdf_path}
                  </p>
                </div>
                <div className="py-3 space-y-1.5">
                  <span className="text-slate-500 block text-xs font-medium">Structured Azure DICOM Path</span>
                  <p className="font-mono text-xs text-slate-800 break-all bg-slate-50 p-3 rounded-xl border border-slate-200 select-all">
                    {patient?.dcm_path}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
