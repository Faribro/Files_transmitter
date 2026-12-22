'use client'

import React from 'react'
import type { DriveTreeResponse } from '@/lib/driveIndex'

interface TelemetryCardProps {
  telemetry: DriveTreeResponse['telemetry']
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  let val = bytes
  let i = 0
  while (val >= 1024 && i < units.length - 1) {
    val /= 1024
    i += 1
  }
  return `${val.toFixed(val >= 100 || i === 0 ? 0 : 2)} ${units[i]}`
}

function formatSyncTime(iso: string | null): string {
  if (!iso) return 'Not synced yet'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export default function TelemetryCard({ telemetry }: TelemetryCardProps) {
  const gaugePercent = telemetry.indexedNodeCount > 0 ? 78 : 0
  const circumference = 2 * Math.PI * 24
  const dashOffset = circumference * (1 - gaugePercent / 100)

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <h3 className="text-sm font-bold text-slate-900">Cloud Run &amp; Drive API Metrics</h3>

      <div className="mt-4 flex items-center gap-5">
        <svg viewBox="0 0 60 60" className="h-14 w-14 shrink-0 -rotate-90" aria-hidden="true">
          <circle cx="30" cy="30" r="24" fill="none" stroke="#E2E8F0" strokeWidth="7" />
          <circle
            cx="30"
            cy="30"
            r="24"
            fill="none"
            stroke="#0B3C68"
            strokeWidth="7"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            strokeLinecap="round"
          />
        </svg>

        <div className="grid flex-1 grid-cols-3 gap-2">
          <div>
            <div className="text-base font-extrabold text-slate-900 tabular-nums">
              {formatBytes(telemetry.totalStorageBytes)}
            </div>
            <div className="text-[11px] font-medium text-slate-500">Storage</div>
          </div>
          <div>
            <div className="text-base font-extrabold text-slate-900 tabular-nums">
              {telemetry.streamRateMbps > 0 ? `${telemetry.streamRateMbps} MB/s` : '—'}
            </div>
            <div className="text-[11px] font-medium text-slate-500">Sync Rate</div>
          </div>
          <div>
            <div className="text-base font-extrabold text-slate-900 tabular-nums">
              {telemetry.brokenLinksCount}
            </div>
            <div className="text-[11px] font-medium text-slate-500">Broken Links</div>
          </div>
        </div>
      </div>

      <div className="mt-3 text-[11px] font-medium text-slate-500">
        {telemetry.apiVersion} &bull; Last sync: {formatSyncTime(telemetry.lastSyncedAt)}
      </div>
    </div>
  )
}
