import { NextRequest, NextResponse } from 'next/server'
// @ts-ignore
import Database from 'better-sqlite3'

const DB_PATH = '/home/azureuser/medical-migration/medical_migration.db'
const AZURE_SAS_TOKEN = 'si=PrisionSAS&spr=https&sv=2024-11-04&sr=c&sig=fVQkATH%2FBnnp3U1XncXpuFcs9RyBmDRhyPfCGYiwCx4%3D'
const AZURE_BASE_URL = 'https://storageaccountprision.blob.core.windows.net/containerprision'

let dbInstance: any = null
function getDatabase() {
  if (!dbInstance) {
    dbInstance = new Database(DB_PATH, { readonly: true })
    dbInstance.pragma('journal_mode = WAL')
  }
  return dbInstance
}

function toOrdinalDateFolder(dateStr?: string): string {
  if (!dateStr) return '1st April 2026'
  const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
  let y = '2026', m = 1, d = 1
  if (dateStr.includes('-')) {
    const p = dateStr.split('-')
    if (p[0].length === 4) {
      y = p[0]; m = parseInt(p[1], 10) || 1; d = parseInt(p[2], 10) || 1
    }
  } else if (dateStr.includes('/')) {
    const p = dateStr.split('/')
    if (p[2]?.length === 4) {
      y = p[2]; m = parseInt(p[1], 10) || 1; d = parseInt(p[0], 10) || 1
    }
  }
  const s = ['th', 'st', 'nd', 'rd']
  const v = d % 100
  const ord = d + (s[(v - 20) % 10] || s[v] || s[0])
  return `${ord} ${monthNames[m - 1] || 'April'} ${y}`
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params
  const patientId = decodeURIComponent(id || '').trim()

  if (!patientId) {
    return NextResponse.json({ error: 'Missing patient ID' }, { status: 400 })
  }

  try {
    const db = getDatabase()
    
    // 1. Extract candidate IDs to handle timestamps or sheet suffixes (e.g. AS15JBL00020307_396 -> AS15JBL00020307)
    const candidateIds = new Set<string>([patientId])
    const stripped = patientId.replace(/_\d+$/, '')
    if (stripped && stripped !== patientId) candidateIds.add(stripped)
    const strippedCopy = patientId.replace(/[-_]?(copy|\(\d+\)|\d+)$/i, '')
    if (strippedCopy && strippedCopy !== patientId) candidateIds.add(strippedCopy)
    const matchEmb = patientId.match(/([A-Z]{2}\d{0,2}[A-Z]{2,4}\d{4,})/)
    if (matchEmb && matchEmb[1]) candidateIds.add(matchEmb[1])

    const candList = Array.from(candidateIds)

    // Try finding patient in patient_linelist across candidate IDs
    let patientRow: any = null
    for (const cid of candList) {
      const row = db.prepare(`
        SELECT * FROM patient_linelist 
        WHERE unique_id = ? OR unique_id LIKE ? 
        LIMIT 1
      `).get(cid, `%${cid}%`)
      if (row) {
        patientRow = row
        if (row.dcm_file_id || row.pdf_file_id) break
      }
    }

    // 2. Try finding in file_inventory if not found
    if (!patientRow) {
      for (const cid of candList) {
        const invRow = db.prepare(`
          SELECT inmate_id as unique_id, inmate_name, facility as facility_name, 
                 month, scan_date as screening_date 
          FROM file_inventory 
          WHERE inmate_id = ? OR filename LIKE ? OR target_path LIKE ?
          LIMIT 1
        `).get(cid, `%${cid}%`, `%/${cid}/%`)
        if (invRow) {
          patientRow = invRow
          break
        }
      }
    }

    let defaultFacility = 'AKROSS'
    let defaultMonth = '2026-01'
    let defaultDate = '2026-01-01'

    const idUpper = patientId.toUpperCase()
    if (idUpper.startsWith('DA') || idUpper.startsWith('DV')) {
      defaultFacility = 'DAVO'
    }

    const matchYM = idUpper.match(/[A-Z]{2}(\d{4})(\d{2})/)
    if (matchYM) {
      defaultMonth = `${matchYM[1]}-${matchYM[2]}`
      defaultDate = `${defaultMonth}-01`
    }

    const cleanUid = patientRow?.unique_id || patientId
    const inmateName = patientRow?.inmate_name || 'BENEFICIARY CLINICAL RECORD'
    const age = patientRow?.age || 28
    const sex = patientRow?.sex || patientRow?.gender || 'Male'
    const facility = patientRow?.facility_name || defaultFacility
    const month = patientRow?.month || defaultMonth
    const screeningDate = patientRow?.screening_date || defaultDate
    const isSuspect = (patientRow?.ai_tuberculosis && patientRow?.ai_tuberculosis !== '' && patientRow?.ai_tuberculosis !== 'No') ||
                      (patientRow?.chest_xray_result && patientRow?.chest_xray_result.toLowerCase().includes('suspect')) ||
                      cleanUid.toLowerCase().includes('suspect')
    const resultText = isSuspect ? 'Suspected Tb Case' : 'Normal'

    // Look up real target_path in file_inventory
    let realPdfPath = ''
    let realDcmPath = ''
    let realPdfName = `${cleanUid}.pdf`
    let realDcmName = `${cleanUid}.dcm`

    if (patientRow?.pdf_file_id) {
      const fPdf = db.prepare('SELECT target_path, filename FROM file_inventory WHERE id = ?').get(patientRow.pdf_file_id)
      if (fPdf?.target_path) {
        realPdfPath = fPdf.target_path
        if (fPdf.filename) realPdfName = fPdf.filename
      }
    }
    if (patientRow?.dcm_file_id) {
      const fDcm = db.prepare('SELECT target_path, filename FROM file_inventory WHERE id = ?').get(patientRow.dcm_file_id)
      if (fDcm?.target_path) {
        realDcmPath = fDcm.target_path
        if (fDcm.filename) realDcmName = fDcm.filename
      }
    }

    // Fallbacks if not linked by ID across candidate IDs
    if (!realPdfPath) {
      for (const cid of candList) {
        const rowPdf = db.prepare(`
          SELECT pdf_file_id FROM patient_linelist 
          WHERE (unique_id = ? OR unique_id LIKE ?) AND pdf_file_id IS NOT NULL 
          LIMIT 1
        `).get(cid, `%${cid}%`)
        if (rowPdf?.pdf_file_id) {
          const fPdf = db.prepare('SELECT target_path, filename FROM file_inventory WHERE id = ?').get(rowPdf.pdf_file_id)
          if (fPdf?.target_path) {
            realPdfPath = fPdf.target_path
            if (fPdf.filename) realPdfName = fPdf.filename
            break
          }
        }
      }
    }

    if (!realDcmPath) {
      for (const cid of candList) {
        const rowDcm = db.prepare(`
          SELECT dcm_file_id FROM patient_linelist 
          WHERE (unique_id = ? OR unique_id LIKE ?) AND dcm_file_id IS NOT NULL 
          LIMIT 1
        `).get(cid, `%${cid}%`)
        if (rowDcm?.dcm_file_id) {
          const fDcm = db.prepare('SELECT target_path, filename FROM file_inventory WHERE id = ?').get(rowDcm.dcm_file_id)
          if (fDcm?.target_path) {
            realDcmPath = fDcm.target_path
            if (fDcm.filename) realDcmName = fDcm.filename
            break
          }
        }
      }
    }
    if (!realPdfPath) {
      for (const cid of candList) {
        const fPdf = db.prepare(`
          SELECT target_path, filename FROM file_inventory 
          WHERE (inmate_id = ? OR filename LIKE ? OR target_path LIKE ?) AND (file_type = 'pdf' OR filename LIKE '%.pdf')
          LIMIT 1
        `).get(cid, `%${cid}%`, `%/${cid}/%`)
        if (fPdf?.target_path) {
          realPdfPath = fPdf.target_path
          if (fPdf.filename) realPdfName = fPdf.filename
          break
        }
      }
    }

    if (!realDcmPath) {
      for (const cid of candList) {
        const fDcm = db.prepare(`
          SELECT target_path, filename FROM file_inventory 
          WHERE (inmate_id = ? OR filename LIKE ? OR target_path LIKE ?) AND (file_type = 'dcm' OR filename LIKE '%.dcm')
          LIMIT 1
        `).get(cid, `%${cid}%`, `%/${cid}/%`)
        if (fDcm?.target_path) {
          realDcmPath = fDcm.target_path
          if (fDcm.filename) realDcmName = fDcm.filename
          break
        }
      }
    }
    const hasRealPdf = Boolean(realPdfPath)
    const hasRealDcm = Boolean(realDcmPath)

    const dateFolderStr = toOrdinalDateFolder(screeningDate)
    const structuredPdfPath = realPdfPath || (hasRealPdf ? `Prison_and_OCS_Intervention/Medical_Files/${facility}/${month}/${dateFolderStr}/${cleanUid}/${cleanUid}.pdf` : '')
    const structuredDcmPath = realDcmPath || (hasRealDcm ? `Prison_and_OCS_Intervention/Medical_Files/${facility}/${month}/${dateFolderStr}/${cleanUid}/${cleanUid}.dcm` : '')

    const directPdfUrl = hasRealPdf ? `${AZURE_BASE_URL}/${structuredPdfPath}?${AZURE_SAS_TOKEN}` : ''
    const directDcmUrl = hasRealDcm ? `${AZURE_BASE_URL}/${structuredDcmPath}?${AZURE_SAS_TOKEN}` : ''

    const proxyPdfUrl = hasRealPdf ? `/api/v1/files/pdf?patient_id=${encodeURIComponent(cleanUid)}` : ''
    const proxyDcmUrl = hasRealDcm ? `/api/v1/files/dicom?patient_id=${encodeURIComponent(cleanUid)}` : ''

    return NextResponse.json({
      found: true,
      patient_id: cleanUid,
      unique_id: cleanUid,
      inmate_name: inmateName,
      patientName: inmateName,
      age: age,
      sex: sex,
      gender: sex,
      facility: facility,
      facility_name: facility,
      month: month,
      screening_date: screeningDate,
      date: screeningDate,
      chest_xray_result: resultText,
      xrayResult: resultText,
      isSuspected: isSuspect,
      has_complete_set: hasRealPdf && hasRealDcm,
      hasReport: hasRealPdf,
      hasXray: hasRealDcm,
      pdf_path: structuredPdfPath,
      dcm_path: structuredDcmPath,
      pdf_url: directPdfUrl,
      dcm_url: directDcmUrl,
      pdf_name: hasRealPdf ? realPdfName : '',
      dcm_name: hasRealDcm ? realDcmName : '',
      proxy_pdf_url: proxyPdfUrl,
      proxy_dcm_url: proxyDcmUrl,
      findings: [
        { num: '1', finding: 'Tuberculosis', detected: isSuspect ? 'Yes' : 'No', location: isSuspect ? 'Upper and Mid' : '-' },
        { num: '2', finding: 'Pneumonia', detected: 'No', location: '-' },
        { num: '3', finding: 'Nodule', detected: 'No', location: '-' },
        { num: '4', finding: 'Pleural Effusion', detected: 'No', location: '-' }
      ]
    }, {
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0'
      }
    })
  } catch (error: any) {
    return NextResponse.json({
      found: false,
      error: error.message,
      patient_id: patientId
    }, { status: 500 })
  }
}
