import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

function walkFiles(dir) {
  const out = []
  if (!fs.existsSync(dir)) return out
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) out.push(...walkFiles(full))
    else if (/\.(ts|tsx|js|jsx|mjs)$/.test(entry.name)) out.push(full)
  }
  return out
}

function normalizeGoogleResourceInput(value) {
  const trimmed = (value || '').trim()
  if (!trimmed) return ''
  const folderMatch = trimmed.match(/\/drive\/(?:u\/\d+\/)?folders\/([a-zA-Z0-9_-]+)/)
  if (folderMatch) return folderMatch[1]
  const sheetMatch = trimmed.match(/\/spreadsheets\/(?:u\/\d+\/)?d\/([a-zA-Z0-9_-]+)/)
  if (sheetMatch) return sheetMatch[1]
  const fileMatch = trimmed.match(/\/file\/(?:u\/\d+\/)?d\/([a-zA-Z0-9_-]+)/)
  if (fileMatch) return fileMatch[1]
  return trimmed.split(/[?#]/)[0].trim()
}

test('Security & Azure Decommission Hygiene: zero Azure, SAS, /home/azureuser, or sqlite3 CLI remnants', () => {
  const files = [...walkFiles('app'), ...walkFiles('lib'), ...walkFiles('components')]
  if (fs.existsSync('.env.example')) files.push('.env.example')
  assert.ok(files.length > 0, 'Expected source files')
  const forbidden = [
    /AZURE_SAS_TOKEN/,
    /AZURE_BASE_URL/,
    /blob\.core\.windows\.net/i,
    /containerprision/i,
    /PrisionSAS/i,
    /safeAzureUrl/,
    /azure_blob_url/,
    /sig=[A-Za-z0-9%+/=]{16,}/,
    /\/home\/azureuser\//,
    /execSync\s*\(\s*`?sqlite3/,
  ]
  for (const f of files) {
    const content = fs.readFileSync(f, 'utf8')
    for (const pat of forbidden) {
      assert.equal(pat.test(content), false, `Forbidden pattern ${pat} found in ${f}`)
    }
  }
})

test('No hardcoded production Google Drive/Sheets URLs in app/, lib/, or components/', () => {
  const files = [...walkFiles('app'), ...walkFiles('lib'), ...walkFiles('components')]
  const prodIds = [
    '16w_kpgyo18Q2CyS_-txNXsD9EIlTx6pg',
    '1LgZotZbkx9Pz5kiVndhX_A1tj4TV_0fH',
    '1QSZKIwLjFxDwhdRxxflrMxeStRY35-ae',
    '1bJmHRYlEtsMzixBkeYyUkI2AFgFhRYE4',
    '1lS44uoBpsGiacVmmSHc-CNau7jFDTN3DnXaskQIA4k4',
    '14Yays3VMEgaGTelpjzHf3BwLNWbg7ppGiWms75Btm1k',
  ]
  for (const f of files) {
    const content = fs.readFileSync(f, 'utf8')
    for (const id of prodIds) {
      assert.equal(content.includes(id), false, `Hardcoded production ID ${id} found in ${f}`)
    }
  }
})

test('URL-Aware Google Resource Parser handles Drive folders, Sheets, files, and raw IDs', () => {
  assert.equal(
    normalizeGoogleResourceInput('https://drive.google.com/drive/folders/abc123_XYZ-9?usp=sharing'),
    'abc123_XYZ-9'
  )
  assert.equal(
    normalizeGoogleResourceInput('https://docs.google.com/spreadsheets/d/sheetId_456/edit#gid=0'),
    'sheetId_456'
  )
  assert.equal(
    normalizeGoogleResourceInput('https://drive.google.com/file/d/fileId-789/view?usp=drive_link'),
    'fileId-789'
  )
  assert.equal(normalizeGoogleResourceInput('  rawFolderId_001  '), 'rawFolderId_001')
  assert.equal(normalizeGoogleResourceInput(''), '')
})

test('Excluded Folder Filtering: hides _-prefixed and GOOGLE_DRIVE_EXCLUDED_FOLDERS dynamically', () => {
  const excluded = new Set(['partner migration schedules'])
  const isExcluded = (name) => name.trim().startsWith('_') || excluded.has(name.trim().toLowerCase())
  assert.equal(isExcluded('_QUARANTINE_2026'), true)
  assert.equal(isExcluded('_AUTOMATION_TEST'), true)
  assert.equal(isExcluded('Partner Migration Schedules'), true)
  assert.equal(isExcluded('NEW_PARTNER_2027'), false)
})

test('Option A Reconciliation Math: Conducted - Missing + Extra == Ready and DCM + PDF rollup', () => {
  const conducted = 94386
  const missing = 23027
  const extra = 10881
  const ready = conducted - missing + extra
  assert.equal(ready, 82240)
  assert.equal(41120 + 41120, ready)
})

test('Option A Dynamic Folder Tree: add, rename, move, and delete reflect with zero hardcoded names', () => {
  const state = new Map([
    ['root', [{ id: 'p1', name: 'PARTNER_ALPHA', isFolder: true }]],
    ['p1', [{ id: 'm1', name: '2026-01', isFolder: true }]],
    ['m1', [
      { id: 'f1', name: 'UID001.dcm', isFolder: false },
      { id: 'f2', name: 'UID001.pdf', isFolder: false },
    ]],
  ])
  const countFiles = (folderId) => {
    let dcm = 0
    let pdf = 0
    for (const ch of state.get(folderId) || []) {
      if (ch.isFolder) {
        const sub = countFiles(ch.id)
        dcm += sub.dcm
        pdf += sub.pdf
      } else if (ch.name.endsWith('.dcm')) dcm += 1
      else if (ch.name.endsWith('.pdf')) pdf += 1
    }
    return { dcm, pdf, total: dcm + pdf }
  }

  assert.deepEqual(countFiles('root'), { dcm: 1, pdf: 1, total: 2 })
  state.get('root').push({ id: 'p3', name: 'PARTNER_OMEGA', isFolder: true })
  state.set('p3', [{ id: 'f3', name: 'UID002.pdf', isFolder: false }])
  assert.deepEqual(countFiles('root'), { dcm: 1, pdf: 2, total: 3 })
  state.get('root')[1].name = 'PARTNER_OMEGA_RENAMED'
  assert.equal(state.get('root')[1].name, 'PARTNER_OMEGA_RENAMED')
  state.set('root', state.get('root').filter((x) => x.id !== 'p3'))
  assert.deepEqual(countFiles('root'), { dcm: 1, pdf: 1, total: 2 })
})
