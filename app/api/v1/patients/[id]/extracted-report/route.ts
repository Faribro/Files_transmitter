import { NextRequest, NextResponse } from 'next/server'
import { getMedicalDb } from '@/lib/db'

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const params = await context.params
  const patientId = decodeURIComponent(params.id || '').trim()

  if (!patientId) {
    return NextResponse.json({ error: 'Missing patient ID' }, { status: 400 })
  }

  let inmateName = ''
  let age = ''
  let gender = ''
  let screeningDate = ''
  let statusResult = 'Pending Clinical Verification'
  let rawText = ''
  let foundInDb = false

  try {
    const db = getMedicalDb()
    if (db) {
      const likePattern = `%${patientId}%`

      // Priority 1: Parameterized query on file_inventory
      const invRow = db
        .prepare(
          `SELECT inmate_name, scan_date, facility
           FROM file_inventory
           WHERE inmate_name IS NOT NULL AND inmate_name != ''
             AND (inmate_id LIKE ? OR filename LIKE ? OR target_file_id LIKE ?)
           LIMIT 1`
        )
        .get(likePattern, likePattern, likePattern) as
        | { inmate_name?: string; scan_date?: string; facility?: string }
        | undefined

      if (invRow) {
        if (invRow.inmate_name) {
          inmateName = invRow.inmate_name.replace(/[\^*_]/g, ' ').replace(/\s+/g, ' ').trim()
          foundInDb = true
        }
        if (invRow.scan_date) {
          screeningDate = invRow.scan_date.split(' ')[0] || invRow.scan_date
        }
      }

      // Priority 2: Parameterized query on patient_linelist
      const lineRow = db
        .prepare(
          `SELECT unique_id, inmate_name, age, sex, screening_date, chest_xray_result, remarks
           FROM patient_linelist
           WHERE unique_id LIKE ? OR pdf_filename LIKE ?
           LIMIT 1`
        )
        .get(likePattern, likePattern) as
        | {
            unique_id?: string
            inmate_name?: string
            age?: string | number
            sex?: string
            screening_date?: string
            chest_xray_result?: string
            remarks?: string
          }
        | undefined

      if (lineRow) {
        if (lineRow.inmate_name && (!inmateName || inmateName.toLowerCase().includes('unknown'))) {
          inmateName = lineRow.inmate_name.replace(/[\^*_]/g, ' ').replace(/\s+/g, ' ').trim()
        }
        if (lineRow.age !== undefined && lineRow.age !== null && String(lineRow.age).trim() !== '') {
          age = `${lineRow.age}Y`
        }
        if (lineRow.sex) gender = lineRow.sex
        if (lineRow.screening_date) screeningDate = lineRow.screening_date
        if (lineRow.chest_xray_result) statusResult = lineRow.chest_xray_result
        if (lineRow.remarks) rawText = lineRow.remarks
        foundInDb = true
      }
    }
  } catch (err) {
    console.error('[extracted-report] Error querying SQLite database:', err)
  }

  const displayName = inmateName || 'Not Available'
  const formattedRawText =
    rawText ||
    [
      'AI Generated Medical Diagnostic Report',
      '==================================================',
      'PATIENT INFORMATION',
      `Patient ID   : ${patientId}`,
      `Patient Name : ${displayName}`,
      `Patient Age  : ${age || '-'}    Gender : ${gender || '-'}`,
      `Study Date   : ${screeningDate || '-'}`,
      '--------------------------------------------------',
      'AI FINDINGS EVALUATION',
      `Result       : ${statusResult}`,
      '',
      'Open the linked PDF report viewer to inspect the original clinical document.',
    ].join('\n')

  return NextResponse.json({
    found: foundInDb,
    patient_id: patientId,
    inmate_name: displayName,
    age,
    gender,
    screening_date: screeningDate,
    chest_xray_result: statusResult,
    findings: [],
    raw_text: formattedRawText,
  })
}
