'use client'

import React from 'react'
import Link from 'next/link'
import { WifiOff, RefreshCw, Database, ArrowLeft, ShieldAlert } from 'lucide-react'

export default function OfflinePage() {
  const handleReload = () => {
    window.location.reload()
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-6 relative overflow-hidden">
      {/* Background glowing gradients */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 left-1/2 -translate-x-1/2 translate-y-1/2 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

      <div className="relative z-10 max-w-md w-full bg-slate-900/80 backdrop-blur-xl border border-slate-800 rounded-2xl p-8 shadow-2xl text-center">
        {/* Offline Icon */}
        <div className="w-20 h-20 mx-auto mb-6 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 shadow-inner">
          <WifiOff className="w-10 h-10 animate-pulse" />
        </div>

        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20 mb-3">
          <ShieldAlert className="w-3.5 h-3.5" />
          Offline Mode Active
        </span>

        <h1 className="text-2xl font-bold tracking-tight text-white mb-2">
          Facility Connection Unavailable
        </h1>

        <p className="text-sm text-slate-400 leading-relaxed mb-6">
          You are currently offline. Any clinical reports or linelists previously visited are safely cached in your local encrypted PWA storage.
        </p>

        {/* Status Card */}
        <div className="bg-slate-950/60 border border-slate-800/80 rounded-xl p-4 text-left mb-6 space-y-2.5">
          <div className="flex items-center gap-2.5 text-xs text-slate-300">
            <Database className="w-4 h-4 text-cyan-400 shrink-0" />
            <span>Cached patient records remain fully accessible</span>
          </div>
          <div className="flex items-center gap-2.5 text-xs text-slate-300">
            <RefreshCw className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Automatic resync once network connectivity is restored</span>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-col sm:flex-row gap-3">
          <button
            onClick={handleReload}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-medium text-sm transition-all shadow-lg shadow-cyan-900/20 active:scale-95"
          >
            <RefreshCw className="w-4 h-4" />
            Retry Connection
          </button>
          <Link
            href="/"
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium text-sm transition-all border border-slate-700/60 active:scale-95"
          >
            <ArrowLeft className="w-4 h-4" />
            Dashboard
          </Link>
        </div>
      </div>

      <footer className="mt-8 text-xs text-slate-500 text-center relative z-10">
        Alliance India TB/HIV Programme • Mobile Field PWA
      </footer>
    </div>
  )
}
