'use client'

import React, { useRef } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { HeatmapBucket } from '@/lib/driveIndex'

interface UploadHeatmapCardProps {
  heatmap: HeatmapBucket[]
  totalScreenings: number
}

const INTENSITY_CLASSES: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: 'bg-slate-100',
  1: 'bg-emerald-100',
  2: 'bg-emerald-200',
  3: 'bg-emerald-400',
  4: 'bg-emerald-600',
}

export default function UploadHeatmapCard({ heatmap, totalScreenings }: UploadHeatmapCardProps) {
  const scrollRef = useRef<HTMLDivElement>(null)

  const slide = (dir: -1 | 1) => {
    scrollRef.current?.scrollBy({ left: dir * 200, behavior: 'smooth' })
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-slate-900">Data Quality &amp; Upload Heatmap</h3>
        <span className="text-[11px] font-medium text-slate-500">
          {totalScreenings.toLocaleString()} Files
        </span>
      </div>

      {heatmap.length === 0 ? (
        <div className="mt-4 rounded-lg border border-dashed border-slate-200 bg-slate-50 px-3 py-6 text-center text-xs text-slate-500">
          Upload consistency grid populates automatically from discovered Drive month and date folders.
        </div>
      ) : (
        <div className="relative mt-4 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => slide(-1)}
            aria-label="Scroll heatmap left"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-xs transition hover:bg-slate-50 hover:text-[#0B3C68]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <div
            ref={scrollRef}
            className="flex flex-1 gap-3 overflow-x-auto scroll-smooth pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {heatmap.map((bucket) => (
              <div key={bucket.key} className="shrink-0">
                <div className="mb-1.5 text-[11px] font-semibold text-slate-600">{bucket.label}</div>
                <div className="grid grid-flow-col grid-rows-4 gap-1">
                  {bucket.days.slice(0, 16).map((d) => (
                    <span
                      key={d.date}
                      title={`${d.date}: ${d.count.toLocaleString()} files`}
                      className={`h-2.5 w-2.5 rounded-[2px] ${INTENSITY_CLASSES[d.intensity]}`}
                    />
                  ))}
                  {Array.from({ length: Math.max(0, 8 - bucket.days.length) }).map((_, idx) => (
                    <span key={`empty-${bucket.key}-${idx}`} className="h-2.5 w-2.5 rounded-[2px] bg-slate-100" />
                  ))}
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => slide(1)}
            aria-label="Scroll heatmap right"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-xs transition hover:bg-slate-50 hover:text-[#0B3C68]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="mt-2.5 text-[11px] font-medium text-slate-500">Historical Upload Consistency</div>
    </div>
  )
}
