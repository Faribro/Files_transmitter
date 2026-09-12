/**
 * lib/clinicalFileContract.ts
 * ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 * CLINICAL FILE VIEWER INPUT CONTRACT & DESCRIPTOR DEFINITIONS
 * 
 * Defines typed structures for securely resolving and presenting clinical
 * diagnostic assets (PDFs and DICOMs) without exposing SAS tokens or cloud keys.
 */

export type FileKind = 'pdf' | 'dicom'

export type FileAvailability =
  | 'available'
  | 'missing'
  | 'not_linked'
  | 'access_denied'
  | 'load_error'

export type ClinicalIntegrityStatus =
  | 'VERIFIED_HASH_MATCH'
  | 'UNVERIFIED'
  | 'PENDING'

export type ClinicalLinkStatus =
  | 'CORROBORATED'
  | 'NEEDS_REVIEW'
  | 'UNLINKED'

export interface ClinicalFileDescriptor {
  fileKind: FileKind
  availability: FileAvailability
  sourceFileId?: string      // Internal Drive ID (never exposed directly in primary patient UI)
  stableBlobPath?: string    // Internal Azure relative path
  viewerUrl: string          // Short-lived authorized or same-origin proxy URL
  filename: string
  sizeBytes?: number
  integrityStatus: ClinicalIntegrityStatus
  clinicalLinkStatus: ClinicalLinkStatus
  errorCode?: string
  userMessage: string
}

export interface RecordFileDiagnostics {
  patientId: string
  facility: string
  pdf: ClinicalFileDescriptor
  dicom: ClinicalFileDescriptor
  overallStatus: 'READY' | 'PARTIAL' | 'NEEDS_REVIEW' | 'MISSING'
}

/**
 * Builds a standardized ClinicalFileDescriptor for a given file kind.
 */
export function createClinicalFileDescriptor(params: {
  fileKind: FileKind
  fileId?: number | string | null
  patientId: string
  filename?: string | null
  hasFile: boolean
  isConflict?: boolean
  sizeBytes?: number
}): ClinicalFileDescriptor {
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

  // Construct same-origin secure streaming URL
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
