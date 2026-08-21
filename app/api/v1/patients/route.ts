import { NextRequest, NextResponse } from 'next/server'
// @ts-ignore
import Database from 'better-sqlite3'

const DB_PATH = '/home/azureuser/medical-migration/medical_migration.db'

let db: any = null
function getDb() {
  if (!db) {
    db = new Database(DB_PATH, { readonly: true })
    db.pragma('journal_mode = WAL')
  }
  return db
}

function normalizeDate(dStr: string | null, monthKey: string): string {
  if (!dStr || dStr === 'None' || dStr.trim() === '') {
    return `${monthKey}-01`
  }
  const s = dStr.trim()
  if (s.includes('/')) {
    const parts = s.split('/')
    if (parts.length === 3) {
      if (parts[2].length === 4) {
        // DD/MM/YYYY
        return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`
      } else if (parts[0].length === 4) {
        // YYYY/MM/DD
        return `${parts[0]}-${parts[1].padStart(2, '0')}-${parts[2].padStart(2, '0')}`
      }
    }
  }
  if (s.includes('-')) {
    const parts = s.split('-')
    if (parts.length === 3) {
      if (parts[0].length === 4) {
        // YYYY-MM-DD
        return `${parts[0]}-${parts[1].padStart(2, '0')}-${parts[2].padStart(2, '0')}`
      } else if (parts[2].length === 4) {
        // DD-MM-YYYY
        return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`
      }
    }
  }
  return `${monthKey}-01`
}

const LEVEL1_CACHE: Record<string, any> = {}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl
  const facilityParam  = (searchParams.get('facility') || 'AKROSS').toUpperCase()
  const monthParam     = searchParams.get('month')
  const dateParam      = searchParams.get('date')
  const subFacParam    = searchParams.get('subfacility')
  const statusParam    = searchParams.get('status') || 'all'
  const page           = parseInt(searchParams.get('page') || '1')
  const limit          = Math.min(parseInt(searchParams.get('limit') || '300'), 500)
  const offset         = (page - 1) * limit

  try {
    const database = getDb()

    // ─── 1. Level 1: Month requested -> return dates with exact totals ──────────
    if (monthParam && !dateParam) {
      const cacheKey = `${facilityParam}_${monthParam}`
      if (LEVEL1_CACHE[cacheKey]) {
        return NextResponse.json(LEVEL1_CACHE[cacheKey], {
          headers: {
            'Cache-Control': 'public, max-age=60, s-maxage=300, stale-while-revalidate=3600',
          }
        })
      }
      const stmt = database.prepare(`
        SELECT 
          screening_date,
          COUNT(*) as total,
          SUM(CASE WHEN ai_tuberculosis IS NOT NULL AND ai_tuberculosis != '' AND ai_tuberculosis != 'No' THEN 1 ELSE 0 END) as s_cnt
        FROM patient_linelist
        WHERE facility_name = ? AND month = ?
        GROUP BY screening_date
      `)
      const rows = stmt.all(facilityParam, monthParam)

      // Aggregate by normalized date string (YYYY-MM-DD)
      const dateMap: Record<string, { total: number; s_cnt: number }> = {}
      for (const r of rows) {
        const normDate = normalizeDate(r.screening_date, monthParam)
        if (!dateMap[normDate]) {
          dateMap[normDate] = { total: 0, s_cnt: 0 }
        }
        dateMap[normDate].total += r.total
        dateMap[normDate].s_cnt += (r.s_cnt || 0)
      }

      const dateList = Object.keys(dateMap).sort().map(d => {
        const item = dateMap[d]
        return {
          date: d,
          total_patients: item.total,
          suspected_count: item.s_cnt,
          not_suspected_count: item.total - item.s_cnt,
          facility_count: 1
        }
      })

      const resPayload = {
        facility: facilityParam,
        month: monthParam,
        dates: dateList,
        total_dates: dateList.length
      }

      LEVEL1_CACHE[cacheKey] = resPayload

      return NextResponse.json(resPayload, {
        headers: {
          'Cache-Control': 'public, max-age=60, s-maxage=300, stale-while-revalidate=3600',
        }
      })
    }

    // ─── 2. Level 2: Date requested -> return subfacilities / units ─────────────
    if (monthParam && dateParam && !subFacParam) {
      const stmt = database.prepare(`
        SELECT 
          facility_name,
          COUNT(*) as total,
          SUM(CASE WHEN ai_tuberculosis IS NOT NULL AND ai_tuberculosis != '' AND ai_tuberculosis != 'No' THEN 1 ELSE 0 END) as s_cnt
        FROM patient_linelist
        WHERE facility_name = ? AND month = ?
        GROUP BY facility_name
      `)
      const rows = stmt.all(facilityParam, monthParam)

      const facilityList = rows.map((r: any) => ({
        facility: r.facility_name,
        total_patients: r.total,
        suspected_count: r.s_cnt || 0,
        not_suspected_count: r.total - (r.s_cnt || 0)
      }))

      if (facilityList.length === 0) {
        facilityList.push({
          facility: facilityParam,
          total_patients: 0,
          suspected_count: 0,
          not_suspected_count: 0
        })
      }

      return NextResponse.json({
        facility: facilityParam,
        month: monthParam,
        date: dateParam,
        facilities: facilityList
      })
    }

    // ─── 3. Level 3: Date & Subfacility requested -> return authentic patients ──
    if (monthParam && dateParam) {
      let query = `
        SELECT 
          id,
          unique_id,
          screening_date,
          facility_name,
          inmate_name,
          chest_xray_result,
          ai_tuberculosis,
          pdf_file_id,
          dcm_file_id,
          pdf_filename
        FROM patient_linelist
        WHERE facility_name = ? AND month = ?
      `
      const params: any[] = [facilityParam, monthParam]

      if (statusParam === 'Suspected') {
        query += ` AND ai_tuberculosis IS NOT NULL AND ai_tuberculosis != '' AND ai_tuberculosis != 'No'`
      } else if (statusParam === 'Not Suspected') {
        query += ` AND (ai_tuberculosis IS NULL OR ai_tuberculosis = '' OR ai_tuberculosis = 'No')`
      }

      query += ` ORDER BY id ASC LIMIT ? OFFSET ?`
      params.push(limit, offset)

      const stmt = database.prepare(query)
      const rows = stmt.all(...params)

      // Total counts query
      const countStmt = database.prepare(`
        SELECT 
          COUNT(*) as total_cnt,
          SUM(CASE WHEN ai_tuberculosis IS NOT NULL AND ai_tuberculosis != '' AND ai_tuberculosis != 'No' THEN 1 ELSE 0 END) as s_cnt
        FROM patient_linelist
        WHERE facility_name = ? AND month = ?
      `)
      const countRes = countStmt.get(facilityParam, monthParam) || { total_cnt: 0, s_cnt: 0 }
      const totalCnt = countRes.total_cnt || 0
      const sCnt = countRes.s_cnt || 0

      const patients = rows.map((r: any) => {
        const isSuspected = r.ai_tuberculosis && r.ai_tuberculosis !== '' && r.ai_tuberculosis !== 'No'
        const status = isSuspected ? 'Suspected' : 'Not Suspected'
        const normDate = normalizeDate(r.screening_date, monthParam)

        return {
          patient_id: r.unique_id || `PAT_${r.id}`,
          inmate_name: r.inmate_name || 'N/A',
          date: normDate,
          facility: r.facility_name,
          status,
          dcm_count: r.dcm_file_id ? 1 : 0,
          pdf_count: r.pdf_file_id ? 1 : 0,
          total_size: 15420000,
          dcm_url: r.dcm_file_id ? `/api/v1/proxy?file_id=${r.dcm_file_id}&type=dcm` : '',
          pdf_url: r.pdf_file_id ? `/api/v1/proxy?file_id=${r.pdf_file_id}&type=pdf` : '',
          dcm_name: `${r.unique_id || 'scan'}.dcm`,
          pdf_name: r.pdf_filename || `${r.unique_id || 'report'}.pdf`
        }
      })

      return NextResponse.json({
        facility: facilityParam,
        month: monthParam,
        date: dateParam,
        subfacility: subFacParam || facilityParam,
        patients,
        total: totalCnt,
        suspected_count: sCnt,
        not_suspected_count: totalCnt - sCnt,
        page,
        limit,
        has_more: offset + patients.length < totalCnt
      })
    }

    return NextResponse.json({ error: 'Invalid parameters' }, { status: 400 })
  } catch (err: any) {
    console.error('Patients API error:', err)
    return NextResponse.json({ error: err.message || 'Failed to fetch patient data' }, { status: 500 })
  }
}
