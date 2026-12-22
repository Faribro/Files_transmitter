'use client'

import React from 'react'
import { Bell, Dna, RefreshCw, Settings, User } from 'lucide-react'

interface TopHeaderProps {
  isSyncing: boolean
  onSync: () => void
  onGoHome: () => void
}

export default function TopHeader({ isSyncing, onSync, onGoHome }: TopHeaderProps) {
  return (
    <header className="sticky top-0 z-40 h-16 w-full border-b border-slate-200 bg-white">
      <div className="mx-auto flex h-full max-w-[1600px] items-center justify-between px-4 md:px-8">
        <button
          type="button"
          onClick={onGoHome}
          className="flex items-center gap-3 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B3C68]/40"
          aria-label="SAMADHAAN OS Home"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-[#0B3C68]">
            <Dna className="h-5 w-5" strokeWidth={2.1} />
          </span>
          <span className="text-xl font-extrabold tracking-tight text-[#0B3C68]">
            SAMADHAAN OS
          </span>
        </button>

        <div className="flex items-center gap-2 md:gap-3">
          <button
            type="button"
            onClick={onSync}
            disabled={isSyncing}
            title="Sync with Google Drive"
            aria-label="Sync with Google Drive"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-transparent text-slate-600 transition hover:border-slate-200 hover:bg-slate-100 hover:text-[#0B3C68] disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${isSyncing ? 'animate-spin text-[#0B3C68]' : ''}`} />
          </button>
          <button
            type="button"
            aria-label="Notifications"
            className="flex h-9 w-9 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100 hover:text-[#0B3C68]"
          >
            <Bell className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Settings"
            className="flex h-9 w-9 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100 hover:text-[#0B3C68]"
          >
            <Settings className="h-4 w-4" />
          </button>
          <span
            className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-slate-100 text-[#0B3C68]"
            aria-label="User Profile"
          >
            <User className="h-4 w-4" />
          </span>
        </div>
      </div>
    </header>
  )
}
