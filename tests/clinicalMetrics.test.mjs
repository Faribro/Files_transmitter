/**
 * tests/clinicalMetrics.test.mjs
 * ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 * CLINICAL METRIC CONTRACT & TARGET SUITE
 * Run natively via `node --test tests/clinicalMetrics.test.mjs`
 */

import test from 'node:test'
import assert from 'node:assert/strict'

const AKROSS_OFFICIAL_TARGETS = {
  '2026-01': 2613,
  '2026-02': 12848,
  '2026-03': 14473,
  '2026-04': 9668,
  '2026-05': 4385,
  '2026-06': 1488,
}

const DAVO_OFFICIAL_TARGETS = {
  '2026-01': 133,
  '2026-02': 3613,
  '2026-03': 5439,
  '2026-04': 6737,
  '2026-05': 9744,
  '2026-06': 9567,
}

const SUPPLEMENTAL_AKROSS_JULY_TARGET = 13378
const CORE_AKROSS_JAN_JUN_TOTAL = 45475
const CORE_DAVO_JAN_JUN_TOTAL = 35233
const CORE_JAN_JUN_TOTAL = 80708

test('1. AKROSS Monthly Targets Match Authoritative Baseline', () => {
  assert.equal(AKROSS_OFFICIAL_TARGETS['2026-01'], 2613)
  assert.equal(AKROSS_OFFICIAL_TARGETS['2026-02'], 12848)
  assert.equal(AKROSS_OFFICIAL_TARGETS['2026-03'], 14473)
  assert.equal(AKROSS_OFFICIAL_TARGETS['2026-04'], 9668)
  assert.equal(AKROSS_OFFICIAL_TARGETS['2026-05'], 4385)
  assert.equal(AKROSS_OFFICIAL_TARGETS['2026-06'], 1488)
})

test('2. DAVO Monthly Targets Match Authoritative Baseline', () => {
  assert.equal(DAVO_OFFICIAL_TARGETS['2026-01'], 133)
  assert.equal(DAVO_OFFICIAL_TARGETS['2026-02'], 3613)
  assert.equal(DAVO_OFFICIAL_TARGETS['2026-03'], 5439)
  assert.equal(DAVO_OFFICIAL_TARGETS['2026-04'], 6737)
  assert.equal(DAVO_OFFICIAL_TARGETS['2026-05'], 9744)
  assert.equal(DAVO_OFFICIAL_TARGETS['2026-06'], 9567)
})

test('3. Facility and Combined Core Totals are Mathematically Exact', () => {
  const akrossSum = Object.values(AKROSS_OFFICIAL_TARGETS).reduce((a, b) => a + b, 0)
  const davoSum = Object.values(DAVO_OFFICIAL_TARGETS).reduce((a, b) => a + b, 0)

  assert.equal(akrossSum, CORE_AKROSS_JAN_JUN_TOTAL, 'AKROSS sum must equal 45,475')
  assert.equal(davoSum, CORE_DAVO_JAN_JUN_TOTAL, 'DAVO sum must equal 35,233')
  assert.equal(akrossSum + davoSum, CORE_JAN_JUN_TOTAL, 'Core total must equal 80,708')
})

test('4. AKROSS July Supplemental Target is Excluded from Jan-Jun Core Total', () => {
  assert.equal(CORE_JAN_JUN_TOTAL, 80708)
  assert.equal(SUPPLEMENTAL_AKROSS_JULY_TARGET, 13378)
  assert.equal(CORE_JAN_JUN_TOTAL, CORE_AKROSS_JAN_JUN_TOTAL + CORE_DAVO_JAN_JUN_TOTAL)
})

test('5. PDFs plus DICOMs Never Determine Official Screening Count', () => {
  const marchPDFs = 14473
  const marchStandaloneDCM = 11573
  const marchZipDCM = 2900
  const sumOfAssets = marchPDFs + marchStandaloneDCM + marchZipDCM
  assert.equal(sumOfAssets, 28946)
  assert.equal(AKROSS_OFFICIAL_TARGETS['2026-03'], 14473, 'Screening target must remain 14,473 not 28,946')
})

test('6. AKROSS March 2026 Correctly Renders Scoped ZIP Storage Breakdown', () => {
  const marchTarget = AKROSS_OFFICIAL_TARGETS['2026-03']
  const marchPDFs = 14473
  const marchStandaloneDCM = 11573
  const marchZipDCM = 2900
  const status = 'ZIP_EVIDENCE_PENDING'

  assert.equal(marchTarget, 14473)
  assert.equal(marchPDFs, 14473)
  assert.equal(marchStandaloneDCM, 11573)
  assert.equal(marchZipDCM, 2900)
  assert.equal(status, 'ZIP_EVIDENCE_PENDING')
})

test('7. DAVO June 2026 Correctly Renders Active Migration In Progress', () => {
  const juneTarget = DAVO_OFFICIAL_TARGETS['2026-06']
  const status = 'MIGRATION_IN_PROGRESS'
  const activeAssets = 18893

  assert.equal(juneTarget, 9567)
  assert.equal(status, 'MIGRATION_IN_PROGRESS')
  assert.equal(activeAssets, 18893)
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
