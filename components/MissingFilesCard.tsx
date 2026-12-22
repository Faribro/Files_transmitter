'use client'

import React from 'react'
import { AlertTriangle, FileText, ScanLine } from 'lucide-react'
import type { MissingBreakdownEntry } from '@/lib/driveIndex'

interface MissingFilesCardProps {
  entries: MissingBreakdownEntry[]
  totalMissing: number
  totalConducted: number
  totalReady: number
}

export default function MissingFilesCard({
  entries,
  totalMissing,
  totalConducted,
  totalReady,
}: MissingFilesCardProps) {
  const totalDcmMiss = entries.reduce((acc, e) => acc + e.missingDcm, 0)
  const totalPdfMiss = entries.reduce((acc, e) => acc + e.missingPdf, 0)

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="text-xs font-extrabold uppercase tracking-wider text-slate-900">
        Missing Files Breakdown
      </div>
      <div className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-600">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
        <span>
          {totalMissing.toLocaleString()} Total Unsynced Files ({totalConducted.toLocaleString()} Conducted &minus;{' '}
          {totalReady.toLocaleString()} in Drive)
        </span>
      </div>

      {entries.length === 0 ? (
        <div className="mt-4 rounded-lg border border-dashed border-slate-200 bg-slate-50 p-4 text-center text-xs text-slate-500">
          No root folders indexed yet.
        </div>
      ) : (
        <div className={`mt-4 grid gap-3 ${entries.length >= 2 ? 'grid-cols-2' : 'grid-cols-1'}`}>
          {entries.slice(0, 4).map((entry) => (
            <div
              key={entry.id}
              className="rounded-xl border border-amber-200/80 bg-amber-50/40 p-3"
            >
              <span className="inline-flex items-center rounded-full bg-[#0B3C68] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                {entry.name} MISSING
              </span>
              <div className="mt-2 text-lg font-extrabold text-amber-800 tabular-nums">
                {entry.missingTotal.toLocaleString()} FILES
              </div>
              <div className="text-[10px] font-medium text-slate-600">
                {entry.hasTargetBaseline ? 'Files Pending Sync' : 'Live Drive Only (No Baseline)'}
              </div>

              <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                <div className="rounded-lg border border-amber-200/70 bg-white/80 p-1.5">
                  <div className="flex items-center gap-1 text-[10px] font-bold text-slate-800 tabular-nums">
                    <ScanLine className="h-3 w-3 text-teal-700" />
                    {entry.missingDcm.toLocaleString()}
                  </div>
                  <div className="text-[9px] text-slate-500">DICOM (.dcm)</div>
                </div>
                <div className="rounded-lg border border-amber-200/70 bg-white/80 p-1.5">
                  <div className="flex items-center gap-1 text-[10px] font-bold text-slate-800 tabular-nums">
                    <FileText className="h-3 w-3 text-rose-700" />
                    {entry.missingPdf.toLocaleString()}
                  </div>
                  <div className="text-[9px] text-slate-500">Reports (.pdf)</div>
                </div>
              </div>

              <div className="mt-2.5">
                <div className="mb-1 text-center text-[10px] font-semibold text-amber-800">
                  {entry.queueSharePercent.toFixed(1)}% of queue
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-amber-100">
                  <div
                    className="h-full rounded-full bg-amber-500"
                    style={{ width: `${Math.min(100, entry.queueSharePercent)}%` }}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="mt-3 text-[11px] font-medium text-slate-600">
        Total Unsynced: {totalDcmMiss.toLocaleString()} DICOM (.dcm) &bull; {totalPdfMiss.toLocaleString()} PDF Reports
        (.pdf) = <strong className="text-slate-900">{totalMissing.toLocaleString()} Files Pending</strong>
      </div>
    </div>
  )
}
