/**
 * lib/clinicalMetrics.ts
 * ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 * TYPED CLINICAL METRIC CONTRACT V1.0
 * 
 * Strict data contract separating clinical screening encounters from physical storage objects.
 * Prevents conflation of blobs, retries, and multi-part files with patient counts.
 */

export type MetricStatus =
  | 'VERIFIED_RULES_ONLY'
  | 'REVIEW_REQUIRED'
  | 'ZIP_EVIDENCE_PENDING'
  | 'MIGRATION_IN_PROGRESS'
  | 'PROVISIONAL'
  | 'NO_DATA'

export type SourceType =
  | 'OFFICIAL_PROGRAM_BASELINE'
  | 'SQLITE_PATIENT_LINELIST'
  | 'AZURE_CANONICAL_BLOB'
  | 'DRIVE_FILE_INVENTORY'
  | 'SUPPLEMENTAL_HARMONIZED_TAB'

export interface MonthlyClinicalMetrics {
  facility: 'AKROSS' | 'DAVO'
  month: string // e.g. '2026-01'
  monthLabel: string // e.g. 'Jan 2026'

  // Primary Clinical Targets & Encounters (NEVER derived from blob counts)
  officialScreeningTarget: number
  sheetRowCount: number
  uniqueBeneficiaryCount: number
  encounterCount: number

  // Physical Asset Inventories (Distinct 1:1 Files)
  pdfAssetCount: number
  standaloneDicomAssetCount: number
  zipMemberDicomCount: number
  totalDicomAssetCount: number

  // Verification & Migration State
  hashVerifiedAssetCount: number
  activeMigrationAssetCount: number
  unresolvedLinkCount: number

  // Governance & Lineage Metadata
  metricStatus: MetricStatus
  sourceType: SourceType
  evidenceRunId: string
  lastVerifiedAt: string
  isSupplemental: boolean
  statusDescription: string
  governanceNote: string
}

export interface ProgramTargetSummary {
  akrossJanJunTotal: number
  davoJanJunTotal: number
  coreJanJunTotal: number
  supplementalAkrossJuly2026: number
  gate1HashVerifiedCount: number
  governanceDecision: 'GREEN_FLAG_NOT_ISSUED'
  sourceProtectionState: '100% OF DRIVE ASSETS STRICTLY PROTECTED'
}
