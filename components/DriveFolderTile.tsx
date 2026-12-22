'use client'

import React from 'react'
import RealisticFireBurnOverlay from './RealisticFireBurnOverlay'
import type { FolderSummary } from '@/lib/driveIndex'

interface DriveFolderTileProps {
  folder: FolderSummary
  size?: 'lg' | 'compact'
  isBurning?: boolean
  onOpen: (folder: FolderSummary) => void
}

/**
 * Full-bleed Navy (#123B63) & Warm Gold (#FBC343) Folder SVG tile.
 * Zero outer white card padding, zero Drive triangle logo, top-tab displays ONLY the live file count.
 */
export default function DriveFolderTile({
  folder,
  size = 'lg',
  isBurning = false,
  onOpen,
}: DriveFolderTileProps) {
  const isLarge = size === 'lg'

  return (
    <button
      type="button"
      onClick={() => onOpen(folder)}
      className={`group relative block w-full overflow-hidden rounded-2xl text-left transition-transform duration-200 hover:-translate-y-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B3C68] ${
        isLarge ? 'aspect-[1.08/1]' : 'aspect-[1.16/1]'
      }`}
      aria-label={`Open folder ${folder.name} with ${folder.totalFiles.toLocaleString()} files`}
    >
      <svg
        viewBox="0 0 420 380"
        className="h-full w-full drop-shadow-sm transition-shadow duration-200 group-hover:drop-shadow-md"
        preserveAspectRatio="xMidYMid meet"
        aria-hidden="true"
      >
        {/* Outer Navy Folder Back & Top-Left Tab */}
        <path
          d="M28 18 H172 C194 18 206 34 220 48 H378 C397 48 412 63 412 82 V336 C412 355 397 370 378 370 H42 C23 370 8 355 8 336 V38 C8 27 17 18 28 18 Z"
          fill="#123B63"
        />

        {/* Warm Gold Inner Sheet & Tab Strip */}
        <path
          d="M36 34 H168 C184 34 196 48 210 62 H372 C384 62 394 72 394 84 V178 H26 V44 C26 38 30 34 36 34 Z"
          fill="#FBC343"
        />

        {/* Top-Left Gold Tab: Live Total File Count ONLY */}
        <text
          x="44"
          y={isLarge ? 92 : 94}
          fill="#123B63"
          fontFamily="var(--font-plus-jakarta), var(--font-inter), sans-serif"
          fontWeight="800"
          fontSize={isLarge ? '46' : '44'}
          letterSpacing="-1"
        >
          {folder.totalFiles.toLocaleString()}
        </text>

        {/* Gold Inner Strip: Live DCM & PDF Split */}
        <text
          x="210"
          y={isLarge ? 140 : 142}
          textAnchor="middle"
          fill="#123B63"
          fontFamily="var(--font-inter), sans-serif"
          fontWeight="700"
          fontSize={isLarge ? '22' : '21'}
        >
          {`${folder.dcmCount.toLocaleString()} DCM \u2022 ${folder.pdfCount.toLocaleString()} PDF`}
        </text>

        {/* Navy Front Flap (slight slant matching approved MoHFW mockup) */}
        <path
          d="M38 164 H378 C399 164 414 181 412 202 L400 338 C398 356 383 370 364 370 H42 C23 370 8 355 8 336 L14 192 C15 176 25 164 38 164 Z"
          fill="#0B3C68"
        />
        <path
          d="M38 164 H378 C399 164 414 181 412 202 L400 338 C398 356 383 370 364 370 H42 C23 370 8 355 8 336 L14 192 C15 176 25 164 38 164 Z"
          fill="url(#folderSheen)"
        />

        <defs>
          <linearGradient id="folderSheen" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1B558A" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#082A4A" stopOpacity="0.2" />
          </linearGradient>
        </defs>

        {/* Folder Name Label (Dynamic directly from Drive) */}
        <text
          x="210"
          y={isLarge ? 276 : 272}
          textAnchor="middle"
          fill="#FFFFFF"
          fontFamily="var(--font-plus-jakarta), var(--font-inter), sans-serif"
          fontWeight="800"
          fontSize={
            folder.name.length > 14
              ? '26'
              : folder.name.length > 10
                ? '34'
                : isLarge
                  ? '52'
                  : '38'
          }
          letterSpacing={folder.name.length > 10 ? '0' : '1.5'}
        >
          {folder.name.length > 20 ? `${folder.name.slice(0, 18)}…` : folder.name}
        </text>
      </svg>

      {isBurning && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
          <RealisticFireBurnOverlay durationMs={500} />
        </div>
      )}
    </button>
  )
}
