'use client'

import { motion } from 'framer-motion'
import {
  User, Calendar, FileText, Image as ImageIcon,
  AlertTriangle, CheckCircle2, ChevronRight, Eye
} from 'lucide-react'
import { PatientViewModel } from '@/lib/patientViewModel'

interface RecordCardProps {
  patient: PatientViewModel
  onClick: () => void
}

export default function RecordCard({ patient, onClick }: RecordCardProps) {
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      onClick()
    }
  }

  return (
    <motion.div
      role="button"
      tabIndex={0}
      data-testid="clinical-study-card"
      aria-label={`Patient Record: ${patient.patientName}, ID ${patient.patientId}, Result ${patient.xrayResult}`}
      onClick={onClick}
      onKeyDown={handleKeyDown}
      whileHover={{ scale: 1.02, y: -3 }}
      whileTap={{ scale: 0.98 }}
      className={`relative flex flex-col justify-between p-4 rounded-3xl border transition-all cursor-pointer text-left focus:outline-none focus:ring-4 focus:ring-indigo-500/20 ${
        patient.needsReview
          ? 'bg-amber-50/40 border-amber-300/80 hover:border-amber-400 hover:shadow-xl hover:shadow-amber-200/30'
          : patient.isSuspected
          ? 'bg-rose-50/40 border-rose-200/80 hover:border-rose-400 hover:shadow-xl hover:shadow-rose-200/30'
          : 'bg-white border-slate-200/80 hover:border-indigo-400 hover:shadow-xl hover:shadow-indigo-100/40'
      }`}
    >
      {/* Top Identity Row */}
      <div className="space-y-1.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${
              patient.isSuspected ? 'bg-red-100 text-red-700' : 'bg-indigo-50 text-indigo-700'
            }`}>
              <User className="w-4 h-4" />
            </div>
            <div className="overflow-hidden">
              <h4 className="text-xs font-black text-slate-900 truncate max-w-[160px]">
                {patient.patientName}
              </h4>
              <p className="text-[10px] font-bold text-slate-400 truncate">
                ID: {patient.patientId}
              </p>
            </div>
          </div>

          <div className="flex flex-col items-end gap-1">
            <span className={`text-[9px] font-black px-2 py-0.5 rounded-full ${
              patient.isSuspected
                ? 'bg-red-100 text-red-700 border border-red-200'
                : 'bg-emerald-100 text-emerald-700 border border-emerald-200'
            }`}>
              {patient.xrayResult}
            </span>
            {patient.recordType === 'staff' && (
              <span className="text-[8px] font-black px-1.5 py-0.5 rounded-full bg-purple-100 text-purple-800 border border-purple-200">
                Staff
              </span>
            )}
            {patient.recordType === 'missing_name' && (
              <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                Scan Only
              </span>
            )}
            {(patient.recordType === 'test' || patient.recordType === 'ocr_garbage') && (
              <span className="text-[8px] font-black px-1.5 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-200">
                Test / Excluded
              </span>
            )}
            {patient.needsReview && (
              <span className="text-[8px] font-black px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300 flex items-center gap-0.5">
                <AlertTriangle className="w-2.5 h-2.5 text-amber-600" /> Needs review
              </span>
            )}
          </div>
        </div>

        {/* Demographics & Date */}
        <div className="flex items-center justify-between text-[10px] font-bold text-slate-500 pt-1 border-t border-slate-100">
          <span>Age: <strong className="text-slate-700">{patient.age}Y</strong> ({patient.sex})</span>
          <span className="flex items-center gap-1 text-slate-400">
            <Calendar className="w-3 h-3" /> {patient.screeningDate}
          </span>
        </div>
      </div>

      {/* File Availability Strip */}
      <div className="mt-3 pt-2.5 border-t border-slate-100 space-y-1.5 text-[10px] font-bold">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1 text-slate-500">
            <FileText className="w-3 h-3 text-indigo-500" /> Report
          </span>
          <span className={`font-black ${patient.hasReport ? 'text-indigo-700' : 'text-slate-400'}`}>
            {patient.reportStatusText}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1 text-slate-500">
            <ImageIcon className="w-3 h-3 text-cyan-500" /> X-Ray Scan
          </span>
          <span className={`font-black ${patient.hasXray ? 'text-cyan-700' : 'text-slate-400'}`}>
            {patient.xrayStatusText}
          </span>
        </div>
      </div>

      {/* Action Footer */}
      <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] font-black text-indigo-600">
        <span className="flex items-center gap-1">
          <Eye className="w-3 h-3" /> View Details
        </span>
        <ChevronRight className="w-3.5 h-3.5" />
      </div>
    </motion.div>
  )
}
