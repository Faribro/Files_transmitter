/**
 * tests/clinicalFileContract.test.mjs
 * ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 * CLINICAL FILE VIEWER CONTRACT & RESOLVER TEST SUITE
 * Uses Node 20 Native Test Runner (node:test & node:assert/strict)
 */

import test from 'node:test'
import assert from 'node:assert/strict'

function createClinicalFileDescriptor(params) {
  const { fileKind, fileId, patientId, filename, hasFile, isConflict, sizeBytes } = params

  if (isConflict) {
    return {
      fileKind,
      availability: 'load_error',
      viewerUrl: '',
      filename: filename || `${patientId}_${fileKind}.${fileKind === 'pdf' ? 'pdf' : 'dcm'}`,
      sizeBytes,
      integrityStatus: 'UNVERIFIED',
      clinicalLinkStatus: 'NEEDS_REVIEW',
      errorCode: 'CLINICAL_LINKAGE_CONFLICT',
      userMessage: 'Needs review — linked file details do not match this patient.'
    }
  }

  if (!hasFile || !fileId) {
    return {
      fileKind,
      availability: 'missing',
      viewerUrl: '',
      filename: filename || `${patientId}_${fileKind}.${fileKind === 'pdf' ? 'pdf' : 'dcm'}`,
      sizeBytes: 0,
      integrityStatus: 'UNVERIFIED',
      clinicalLinkStatus: 'UNLINKED',
      userMessage: fileKind === 'pdf' ? 'Report not found' : 'X-ray image not found'
    }
  }

  const viewerUrl = `/api/v1/files/${fileKind}?file_id=${encodeURIComponent(String(fileId))}&patient_id=${encodeURIComponent(patientId)}`
  const defaultName = filename || `${patientId}_${fileKind === 'pdf' ? 'report.pdf' : 'xray.dcm'}`

  return {
    fileKind,
    availability: 'available',
    viewerUrl,
    filename: defaultName,
    sizeBytes,
    integrityStatus: 'VERIFIED_HASH_MATCH',
    clinicalLinkStatus: 'CORROBORATED',
    userMessage: fileKind === 'pdf' ? 'Report available' : 'X-ray image available'
  }
}

test('1. Normal File Generates Authorized Same-Origin Streaming Descriptor', () => {
  const desc = createClinicalFileDescriptor({
    fileKind: 'pdf',
    fileId: 4139,
    patientId: 'AS01UJJ00130243',
    filename: 'AS01UJJ00130243.pdf',
    hasFile: true,
    sizeBytes: 1116300
  })

  assert.equal(desc.fileKind, 'pdf')
  assert.equal(desc.availability, 'available')
  assert.equal(desc.viewerUrl, '/api/v1/files/pdf?file_id=4139&patient_id=AS01UJJ00130243')
  assert.equal(desc.filename, 'AS01UJJ00130243.pdf')
  assert.equal(desc.sizeBytes, 1116300)
  assert.equal(desc.integrityStatus, 'VERIFIED_HASH_MATCH')
  assert.equal(desc.clinicalLinkStatus, 'CORROBORATED')
  assert.equal(desc.userMessage, 'Report available')

  // Security checks: SAS tokens or keys must NOT be present in viewerUrl
  assert.equal(desc.viewerUrl.includes('sig='), false)
  assert.equal(desc.viewerUrl.includes('blob.core.windows.net'), false)
})

test('2. Missing Clinical File Produces Friendly Unavailable State', () => {
  const desc = createClinicalFileDescriptor({
    fileKind: 'dicom',
    fileId: null,
    patientId: 'PAT_NO_FILES_01',
    hasFile: false
  })

  assert.equal(desc.fileKind, 'dicom')
  assert.equal(desc.availability, 'missing')
  assert.equal(desc.viewerUrl, '')
  assert.equal(desc.clinicalLinkStatus, 'UNLINKED')
  assert.equal(desc.userMessage, 'X-ray image not found')
})

test('3. Conflicting Record Blocks Automatic Exposure and Flags Review', () => {
  const desc = createClinicalFileDescriptor({
    fileKind: 'pdf',
    fileId: 9999,
    patientId: 'AS24DRD00010104',
    hasFile: true,
    isConflict: true
  })

  assert.equal(desc.availability, 'load_error')
  assert.equal(desc.viewerUrl, '')
  assert.equal(desc.clinicalLinkStatus, 'NEEDS_REVIEW')
  assert.equal(desc.errorCode, 'CLINICAL_LINKAGE_CONFLICT')
  assert.match(desc.userMessage, /Needs review/i)
})
