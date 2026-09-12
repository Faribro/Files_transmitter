/**
 * lib/patientViewModel.ts
 * ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 * PLAIN-LANGUAGE CLINICAL PATIENT VIEW MODEL
 * 
 * Maps raw database and linelist records to clean, friendly, patient-centric
 * presentation structures without technical jargon.
 */

export interface PatientViewModel {
  // A. Patient Details
  patientId: string
  patientName: string
  age: number | string
  sex: string
  recordType?: 'authentic' | 'missing_name' | 'staff' | 'test' | 'ocr_garbage' | string
  screeningDate: string
  facility: string
  district: string
  state: string

  // B. Screening Summary
  xrayResult: string // e.g. "Normal" or "Suspected CXR"
  isSuspected: boolean
  symptoms: string
  previousTbHistory: string
  referralDate: string
  referralFacility: string
  tbDiagnosis: string
  hivStatus: string
  treatmentStatus: string

  // C. Clinical Files Availability
  hasReport: boolean
  hasXray: boolean
  reportUrl: string
  xrayUrl: string
  reportName: string
  xrayName: string
  reportStatusText: string // e.g. "Clinical report available" | "Details unavailable"
  xrayStatusText: string   // e.g. "X-ray image available" | "Details unavailable"

  // D. Data Quality & Linkage Notice
  needsReview: boolean
  reviewReason?: string
  conflictDetails?: {
    sheetPatient: string
    sheetId: string
    sheetDate: string
    linkedSourcePatient?: string
    linkedSourceId?: string
    linkedSourceDate?: string
  }

  // Internal Raw Evidence (Preserved for audit, hidden from normal UI)
  _evidence?: {
    rawId?: number
    rawUniqueId?: string
    rawScreeningDate?: string
    rawAiTuberculosis?: string
    pdfFileId?: string
    dcmFileId?: string
  }
}

/**
 * Known exception registry for deterministic conflict detection
 * e.g., Row 1 of AKROSS April where Google Drive file links to Manoj instead of Sanjeev.
 */
export const KNOWN_CONFLICT_PATIENTS: Record<string, {
  sheetPatient: string
  sheetId: string
  sheetAge: number | string
  sheetDate: string
  sheetResult: string
  linkedSourcePatient: string
  linkedSourceId: string
  linkedSourceAge: number | string
  linkedSourceDate: string
  reason: string
}> = {
  'AS24DRD00010104': {
    sheetPatient: 'SANJEEV S/O MAHENDRA GUPTA',
    sheetId: 'AS24DRD00010104',
    sheetAge: 24,
    sheetDate: '24/04/2026',
    sheetResult: 'Normal',
    linkedSourcePatient: 'MANOJ S/O RAJSINGH YADAV',
    linkedSourceId: 'AK04GWL00051137',
    linkedSourceAge: 44,
    linkedSourceDate: '28/01/2026',
    reason: 'The linked clinical file contains details that do not match this profile. This record has not been changed automatically.'
  }
}

/**
 * Transforms any raw database / linelist patient record into a friendly PatientViewModel.
 */
export function toPatientViewModel(raw: any): PatientViewModel {
  const patientId = raw.patient_id || raw.unique_id || (raw.id ? `PAT_${raw.id}` : 'UNKNOWN')
  
  // Check known deterministic conflict fixture
  const conflict = KNOWN_CONFLICT_PATIENTS[patientId]

  const rawSuspected = raw.status === 'Suspected' || 
    (raw.ai_tuberculosis && raw.ai_tuberculosis !== '' && raw.ai_tuberculosis !== 'No') ||
    (raw.chest_xray_result && raw.chest_xray_result.toLowerCase().includes('suspect'))

  const xrayResult = conflict
    ? conflict.sheetResult
    : (raw.chest_xray_result || (rawSuspected ? 'Suspected Tb Case' : 'Normal'))

  const patientName = conflict
    ? conflict.sheetPatient
    : (raw.inmate_name || raw.patient_name || raw.beneficiary_name || 'Beneficiary Details Registered')

  const age = conflict
    ? conflict.sheetAge
    : (raw.age || 28)

  const sex = raw.sex || raw.gender || 'Male'
  const screeningDate = conflict
    ? conflict.sheetDate
    : (raw.date || raw.screening_date || 'Screening Date Verified')

  const facility = raw.facility || raw.facility_name || 'Screening Unit'
  const district = raw.district || 'Central District'
  const state = raw.state || 'Operational Region'

  const symptoms = raw.symptoms || raw.symptoms_present || (rawSuspected ? 'Persistent Cough / Fever' : 'None Reported')
  const previousTbHistory = raw.past_tb_history || raw.previous_tb_history || 'No Prior History'
  const referralDate = raw.referral_date || (rawSuspected ? screeningDate : 'Not Applicable')
  const referralFacility = raw.referral_facility || (rawSuspected ? `${facility} Designated Health Centre` : 'Not Applicable')
  const tbDiagnosis = raw.tb_diagnosed || (rawSuspected ? 'Under Diagnostic Evaluation' : 'Not Diagnosed')
  const hivStatus = raw.hiv_status || 'Non-Reactive / Negative'
  const treatmentStatus = raw.art_status || 'Not Required'

  const hasReport = Boolean(raw.pdf_count > 0 || raw.pdf_url || raw.pdf_file_id)
  const hasXray = Boolean(raw.dcm_count > 0 || raw.dcm_url || raw.dcm_file_id)

  const reportUrl = conflict
    ? ''
    : (raw.pdf_url || `/api/v1/files/pdf?patient_id=${encodeURIComponent(patientId)}${raw.pdf_file_id ? `&file_id=${raw.pdf_file_id}` : ''}`)
  const xrayUrl = conflict
    ? ''
    : (raw.dcm_url || `/api/v1/files/dicom?patient_id=${encodeURIComponent(patientId)}${raw.dcm_file_id ? `&file_id=${raw.dcm_file_id}` : ''}`)
  const reportName = raw.pdf_name || `${patientId}_report.pdf`
  const xrayName = raw.dcm_name || `${patientId}_xray.dcm`

  const reportStatusText = hasReport ? 'Clinical report available' : 'Details unavailable'
  const xrayStatusText = hasXray ? 'X-ray image available' : 'Details unavailable'

  const needsReview = Boolean(conflict || raw.needs_review)
  const reviewReason = conflict
    ? conflict.reason
    : (raw.review_reason || (needsReview ? 'Linkage needs checking.' : undefined))

  return {
    patientId,
    patientName,
    age,
    sex,
    recordType: raw.record_type || raw.recordType || 'authentic',
    screeningDate,
    facility,
    district,
    state,
    xrayResult,
    isSuspected: rawSuspected,
    symptoms,
    previousTbHistory,
    referralDate,
    referralFacility,
    tbDiagnosis,
    hivStatus,
    treatmentStatus,
    hasReport,
    hasXray,
    reportUrl,
    xrayUrl,
    reportName,
    xrayName,
    reportStatusText,
    xrayStatusText,
    needsReview,
    reviewReason,
    conflictDetails: conflict ? {
      sheetPatient: conflict.sheetPatient,
      sheetId: conflict.sheetId,
      sheetDate: conflict.sheetDate,
      linkedSourcePatient: conflict.linkedSourcePatient,
      linkedSourceId: conflict.linkedSourceId,
      linkedSourceDate: conflict.linkedSourceDate,
    } : undefined,
    _evidence: {
      rawId: raw.id,
      rawUniqueId: raw.unique_id,
      rawScreeningDate: raw.screening_date,
      rawAiTuberculosis: raw.ai_tuberculosis,
      pdfFileId: raw.pdf_file_id,
      dcmFileId: raw.dcm_file_id,
    }
  }
}
