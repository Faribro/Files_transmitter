import fs from 'node:fs'
import Database from 'better-sqlite3'

export type SqliteDb = Database.Database

let medicalDbInstance: SqliteDb | null = null
let medicalDbChecked = false

export function getMedicalDbPath(): string {
  return process.env.MEDICAL_DB_PATH || '/tmp/medical_migration.db'
}

/**
 * Shared read-only singleton for the legacy medical_migration.db SQLite file.
 * Returns null gracefully when running purely against live Google Drive
 * (e.g. on Cloud Run without a mounted SQLite snapshot).
 * Never sets journal_mode=WAL on a read-only handle.
 */
export function getMedicalDb(): SqliteDb | null {
  if (medicalDbChecked) {
    return medicalDbInstance
  }
  const dbPath = getMedicalDbPath()
  medicalDbChecked = true
  try {
    if (!fs.existsSync(dbPath)) {
      return null
    }
    medicalDbInstance = new Database(dbPath, {
      readonly: true,
      fileMustExist: true,
    })
    return medicalDbInstance
  } catch (err) {
    console.warn(`[lib/db] Unable to open read-only SQLite at ${dbPath}:`, err)
    medicalDbInstance = null
    return null
  }
}

export function resetMedicalDbForTests(): void {
  if (medicalDbInstance) {
    try {
      medicalDbInstance.close()
    } catch {
      // ignore close errors during teardown
    }
  }
  medicalDbInstance = null
  medicalDbChecked = false
}
