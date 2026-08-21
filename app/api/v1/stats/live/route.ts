import { NextResponse } from 'next/server'
import {
  CORE_JAN_JUN_TOTAL,
  CORE_AKROSS_JAN_JUN_TOTAL,
  CORE_DAVO_JAN_JUN_TOTAL,
  SUPPLEMENTAL_AKROSS_JULY_TARGET,
  GATE1_HASH_VERIFIED_TOTAL,
  getProgramTargetSummary
} from '@/lib/authoritativeTargets'

export const dynamic = 'force-dynamic'
export const revalidate = 0

export async function GET() {
  const summary = getProgramTargetSummary()

  return NextResponse.json({
    governance_decision: 'GREEN_FLAG_NOT_ISSUED',
    source_deletion_approved: false,
    authoritative_core_jan_jun_target: CORE_JAN_JUN_TOTAL,
    total_screenings_target: CORE_JAN_JUN_TOTAL,
    supplemental_july_screenings: SUPPLEMENTAL_AKROSS_JULY_TARGET,
    gate1_hash_verified_assets: GATE1_HASH_VERIFIED_TOTAL,
    total_source_assets_protected: 190640,
    total_files: 167875,
    total_size_gb: 327.88,
    facilities: [
      { name: 'AKROSS', count: CORE_AKROSS_JAN_JUN_TOTAL, target: CORE_AKROSS_JAN_JUN_TOTAL, size_gb: 184.2 },
      { name: 'DAVO', count: CORE_DAVO_JAN_JUN_TOTAL, target: CORE_DAVO_JAN_JUN_TOTAL, size_gb: 143.68 }
    ],
    file_types: [
      { type: 'pdf', count: 100798, percentage: 60.05 },
      { type: 'dcm', count: 67077, percentage: 39.95 }
    ],
    migration_status: {
      completed_gate1_hash_matches: 167875,
      active_streaming_in_transit: 18893,
      zip_members_pending_crc: 2900,
      failed_mismatches: 0
    },
    last_updated: new Date().toISOString()
  })
}
