'use client'

import React from 'react'
import { CheckCircle2, FileText, ScanLine, Stethoscope } from 'lucide-react'
import type { DriveTreeResponse } from '@/lib/driveIndex'

interface KpiSummaryBarProps {
  kpis: DriveTreeResponse['kpis']
  isLoading?: boolean
}

export default function KpiSummaryBar({ kpis, isLoading }: KpiSummaryBarProps) {
  const pct = Math.max(0, Math.min(100, kpis.syncPercent))

  return (
    <section
      aria-label="Key Performance Indicators"
      className={`grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 transition-opacity ${
        isLoading ? 'opacity-70' : 'opacity-100'
      }`}
    >
      {/* Card 1: Total CXR Conducted */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-700">
          <Stethoscope className="h-4 w-4 text-slate-500" />
          <span>Total CXR Conducted</span>
        </div>
        <div className="mt-3 flex items-end justify-between gap-2">
          <span className="text-3xl font-extrabold tracking-tight text-slate-900 tabular-nums">
            {kpis.totalConducted.toLocaleString()}
          </span>
          <div className="text-right text-xs font-medium text-slate-500 leading-tight">
            {kpis.missingTotal > 0 ? (
              <div className="text-amber-700">{kpis.missingTotal.toLocaleString()} pending</div>
            ) : (
              <div className="text-emerald-700">Live Drive Total</div>
            )}
            <div className="text-slate-600">{pct}% of Target</div>
          </div>
        </div>
        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-[#0B3C68] transition-all duration-500"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* Card 2: Ready in Drive */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-700">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          <span>Ready in Drive</span>
        </div>
        <div className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900 tabular-nums">
          {kpis.readyInDrive.toLocaleString()}
        </div>
        <p className="mt-2 text-xs font-medium text-slate-500 truncate">{kpis.childBreakdownLabel}</p>
      </div>

      {/* Card 3: PDF Reports (.pdf) */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-700">
            <FileText className="h-4 w-4 text-rose-700" />
            <span>PDF Reports (.pdf)</span>
          </div>
          <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700 border border-rose-200/70">
            Verified PDFs
          </span>
        </div>
        <div className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900 tabular-nums">
          {kpis.pdfCount.toLocaleString()}
        </div>
        <p className="mt-2 text-xs font-medium text-slate-500 truncate">{kpis.pdfBreakdownLabel}</p>
      </div>

      {/* Card 4: DICOM Scans (.dcm) */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-700">
            <ScanLine className="h-4 w-4 text-teal-700" />
            <span>DICOM Scans (.dcm)</span>
          </div>
          <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold text-teal-700 border border-teal-200/70">
            Verified DCMs
          </span>
        </div>
        <div className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900 tabular-nums">
          {kpis.dcmCount.toLocaleString()}
        </div>
        <p className="mt-2 text-xs font-medium text-slate-500 truncate">{kpis.dcmBreakdownLabel}</p>
      </div>
    </section>
  )
}
