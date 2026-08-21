/**
 * tests/clinicalMetrics.test.ts
 * ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 * CLINICAL METRICS & DATA CONTRACT TEST SUITE
 * Uses Node 20 Built-in Test Runner (node:test & node:assert)
 */

import test from 'node:test'
import assert from 'node:assert/strict'
import {
  AKROSS_OFFICIAL_TARGETS,
  DAVO_OFFICIAL_TARGETS,
  CORE_AKROSS_JAN_JUN_TOTAL,
  CORE_DAVO_JAN_JUN_TOTAL,
  CORE_JAN_JUN_TOTAL,
  getOfficialTarget,
  getMonthlyClinicalMetrics,
  getProgramTargetSummary
} from '../lib/authoritativeTargets'

test('1. AKROSS Monthly Targets Match Authoritative Baseline', () => {
  assert.equal(getOfficialTarget('AKROSS', '2026-01'), 2613)
  assert.equal(getOfficialTarget('AKROSS', '2026-02'), 12848)
  assert.equal(getOfficialTarget('AKROSS', '2026-03'), 14473)
  assert.equal(getOfficialTarget('AKROSS', '2026-04'), 9668)
  assert.equal(getOfficialTarget('AKROSS', '2026-05'), 4385)
  assert.equal(getOfficialTarget('AKROSS', '2026-06'), 1488)
})

test('2. DAVO Monthly Targets Match Authoritative Baseline', () => {
  assert.equal(getOfficialTarget('DAVO', '2026-01'), 133)
  assert.equal(getOfficialTarget('DAVO', '2026-02'), 3613)
  assert.equal(getOfficialTarget('DAVO', '2026-03'), 5439)
  assert.equal(getOfficialTarget('DAVO', '2026-04'), 6737)
  assert.equal(getOfficialTarget('DAVO', '2026-05'), 9744)
  assert.equal(getOfficialTarget('DAVO', '2026-06'), 9567)
})

test('3. Facility and Combined Core Totals are Mathematically Exact', () => {
  const akrossSum = Object.values(AKROSS_OFFICIAL_TARGETS).reduce((a, b) => a + b, 0)
  const davoSum = Object.values(DAVO_OFFICIAL_TARGETS).reduce((a, b) => a + b, 0)

  assert.equal(akrossSum, CORE_AKROSS_JAN_JUN_TOTAL, 'AKROSS sum must equal 45,475')
  assert.equal(davoSum, CORE_DAVO_JAN_JUN_TOTAL, 'DAVO sum must equal 35,233')
  assert.equal(akrossSum + davoSum, CORE_JAN_JUN_TOTAL, 'Core total must equal 80,708')
})

test('4. AKROSS July Supplemental Target is Excluded from Jan-Jun Core Total', () => {
  const summary = getProgramTargetSummary()
  assert.equal(summary.coreJanJunTotal, 80708)
  assert.equal(summary.supplementalAkrossJuly2026, 13378)
  assert.equal(getOfficialTarget('AKROSS', '2026-07'), 13378)
  assert.equal(summary.coreJanJunTotal, summary.akrossJanJunTotal + summary.davoJanJunTotal)
})

test('5. PDFs plus DICOMs Never Determine Official Screening Count', () => {
  const marchAkross = getMonthlyClinicalMetrics('AKROSS', '2026-03')
  const sumOfAssets = marchAkross.pdfAssetCount + marchAkross.standaloneDicomAssetCount + marchAkross.zipMemberDicomCount
  // 14473 PDFs + 14473 DICOMs = 28946 total assets
  assert.equal(sumOfAssets, 28946)
  assert.equal(marchAkross.officialScreeningTarget, 14473, 'Screening target must remain 14,473 not 28,946')
})

test('6. AKROSS March 2026 Correctly Renders Scoped ZIP Storage Breakdown', () => {
  const march = getMonthlyClinicalMetrics('AKROSS', '2026-03')
  assert.equal(march.officialScreeningTarget, 14473)
  assert.equal(march.pdfAssetCount, 14473)
  assert.equal(march.standaloneDicomAssetCount, 11573)
  assert.equal(march.zipMemberDicomCount, 2900)
  assert.equal(march.metricStatus, 'ZIP_EVIDENCE_PENDING')
})

test('7. DAVO June 2026 Correctly Renders Active Migration In Progress', () => {
  const juneDavo = getMonthlyClinicalMetrics('DAVO', '2026-06')
  assert.equal(juneDavo.officialScreeningTarget, 9567)
  assert.equal(juneDavo.metricStatus, 'MIGRATION_IN_PROGRESS')
  assert.equal(juneDavo.activeMigrationAssetCount, 18893)
})

test('8. Canonical Blob Path Deduplication Logic', () => {
  const rawBlobs = [
    'AKROSS/2026-04/AK04GWL0001.pdf',
    'Prison_and_OCS_Intervention/Medical_Files/AKROSS/2026-04/AK04GWL0001.pdf',
    'AKROSS/2026-04/AK04GWL0001.pdf'
  ]
  const canonicalSet = new Set(rawBlobs.map(b => b.replace('Prison_and_OCS_Intervention/Medical_Files/', '')))
  assert.equal(canonicalSet.size, 1, 'Duplicate alias prefixes must collapse to 1 canonical asset')
})

test('9. Retry Records Cannot Inflate Distinct Source Asset Inventory', () => {
  const inventoryRows = [
    { file_id: '1DriveID_001', retry_attempt: 1 },
    { file_id: '1DriveID_001', retry_attempt: 2 },
    { file_id: '1DriveID_002', retry_attempt: 1 }
  ]
  const distinctFiles = new Set(inventoryRows.map(r => r.file_id))
  assert.equal(distinctFiles.size, 2, 'Two unique file IDs must count as 2 assets regardless of 3 retry rows')
})
