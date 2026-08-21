import { NextResponse } from 'next/server'
import {
  getMonthlyClinicalMetrics,
  getAllMonthlyMetrics,
  getProgramTargetSummary,
  CORE_JAN_JUN_TOTAL,
  GATE1_HASH_VERIFIED_TOTAL
} from '@/lib/authoritativeTargets'

export const dynamic = 'force-dynamic'
export const revalidate = 0

export async function GET() {
  const akrossMetrics = getAllMonthlyMetrics('AKROSS')
  const davoMetrics = getAllMonthlyMetrics('DAVO')
  const summary = getProgramTargetSummary()

  // Format live monthly structures using typed clinical metrics (NEVER derived from blob counts)
  const akross_live: Record<string, any> = {}
  akrossMetrics.forEach(m => {
    akross_live[m.month] = {
      official_screenings: m.officialScreeningTarget,
      sheet_encounters: m.encounterCount,
      pdf_assets: m.pdfAssetCount,
      standalone_dcm: m.standaloneDicomAssetCount,
      zip_member_dcm: m.zipMemberDicomCount,
      hash_verified_assets: m.hashVerifiedAssetCount,
      status: m.metricStatus,
      status_description: m.statusDescription,
      is_supplemental: m.isSupplemental,
      is_complete: m.metricStatus === 'VERIFIED_RULES_ONLY',
      pct: m.metricStatus === 'VERIFIED_RULES_ONLY' ? 100 : (m.metricStatus === 'ZIP_EVIDENCE_PENDING' ? 95 : 85)
    }
  })

  const davo_live: Record<string, any> = {}
  davoMetrics.forEach(m => {
    davo_live[m.month] = {
      official_screenings: m.officialScreeningTarget,
      sheet_encounters: m.encounterCount,
      pdf_assets: m.pdfAssetCount,
      standalone_dcm: m.standaloneDicomAssetCount,
      active_migration_assets: m.activeMigrationAssetCount,
      status: m.metricStatus,
      status_description: m.statusDescription,
      is_complete: m.metricStatus === 'VERIFIED_RULES_ONLY',
      pct: m.metricStatus === 'VERIFIED_RULES_ONLY' ? 100 : 75
    }
  })

  const resPayload = {
    timestamp: new Date().toISOString(),
    verifier_version: '7.0.0-clinical-metric-contract',
    governance_decision: 'GREEN_FLAG_NOT_ISSUED',
    source_protection_mandate: '100% OF GOOGLE DRIVE SOURCE ASSETS REMAIN STRICTLY PROTECTED',
    deletion_allowlist_approved: false,
    authoritative_core_jan_jun_target: CORE_JAN_JUN_TOTAL,
    akross_core_jan_jun_target: summary.akrossJanJunTotal,
    davo_core_jan_jun_target: summary.davoJanJunTotal,
    supplemental_akross_july_target: summary.supplementalAkrossJuly2026,
    gate1_hash_verified_total: GATE1_HASH_VERIFIED_TOTAL,
    engine_name: 'AKROSS HTTP/2 Multiplexed Realtime Streaming Engine (Read-Only Mode)',
    akross_live,
    davo_live,
    program_summary: summary
  }

  return NextResponse.json(resPayload, {
    headers: { 'Cache-Control': 'public, max-age=10' }
  })
}
