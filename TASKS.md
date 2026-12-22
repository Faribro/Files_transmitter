# Task Checklist & Change Log — SAMADHAAN OS

## Active Checklist

### Phase 1: Cloud Run & Security
- [x] Delete 47 dead/bloat items (including `88.99 MB` `patientsData.json`) + 7 zero-importer legacy UI components
- [x] Prune `package.json` dependencies and add `google-auth-library` + `@types/better-sqlite3`
- [x] Create shared SQLite read-only helper `lib/db.ts` using `process.env.MEDICAL_DB_PATH` (no `WAL`)
- [x] Replace hardcoded `/home/azureuser/...` paths in `lib/serverFileResolver.ts` and `app/api/v1/patients/**`
- [x] Refactor `extracted-report/route.ts` to use parameterized `better-sqlite3` (remove `sqlite3` CLI)
- [x] Move `AZURE_SAS_TOKEN` and `AZURE_BASE_URL` to `lib/env.ts` and strip direct SAS URLs from all server & client payloads
- [x] Update `Dockerfile` (`PORT=8080`, `EXPOSE 8080`, no `HEALTHCHECK`), `next.config.ts` (`samadhaan.allianceindia.org` CSP), `.env.example`, and `.gitignore` (`*.db`, service account JSONs)

### Phase 2: Dynamic Google Drive Option A Engine
- [x] Implement `lib/driveClient.ts`, `lib/driveIndex.ts`, and `lib/driveStreamProxy.ts`
- [x] Add `GET /api/v1/drive/tree` and `POST /api/v1/drive/sync`
- [x] Add `?driveFileId=` and `?source=drive&folderId=` streaming to `/api/v1/files/dicom`, `/api/v1/files/pdf`, and `/api/v1/files/download-batch`

### Phase 3: Dashboard UI & Distraction-Free Deep-Dive
- [x] Implement clean white `TopHeader.tsx` (no search bar, no extra status badges, manual sync trigger)
- [x] Implement 4 live KPI cards in `KpiSummaryBar.tsx` (Root `depth === 0` only)
- [x] Implement `UploadHeatmapCard.tsx` with `< >` slider buttons
- [x] Implement `MissingFilesCard.tsx` (dynamic per-root-folder split, no Primary Root Causes)
- [x] Implement `TelemetryCard.tsx` (radial storage gauge & Drive API v3 telemetry)
- [x] Build full-bleed Navy/Gold `DriveFolderTile.tsx` SVG tiles with `500ms` `RealisticFireBurnOverlay`
- [x] Enforce distraction-free deep-dive (`depth >= 1` hides `KpiSummaryBar`, `UploadHeatmapCard`, `MissingFilesCard`, `TelemetryCard`) in `SamadhaanDashboard.tsx`
- [x] Wire leaf `.pdf` / `.dcm` cards to preserved `PdfReportViewer` and `DicomViewer`

### Phase 4: Verification & Production Cutover
- [x] Decommission deprecated Azure Blob Storage completely across `app/`, `lib/`, `components/`, and `.env.example` (100% Google Drive API v3 sole backend)
- [x] Unify `/api/v1/files/dicom`, `/api/v1/files/pdf`, `/api/v1/files/download-batch`, `/api/v1/files/manifest`, and `/api/v1/proxy` (SSRF external URLs blocked HTTP 400) onto Google Drive
- [x] Add URL-aware `normalizeGoogleResourceInput()`, `GOOGLE_DRIVE_EXCLUDED_FOLDERS`, and `_`-prefix dynamic filtering (`_QUARANTINE_*`, `_AUTOMATION_TEST`, `Partner Migration Schedules`)
- [x] Document verified Google Drive & Sheets link registry + Service Account ACL checklist in `ARCHITECTURE.md` and `walkthrough.md`
- [x] Add Drive API exponential backoff + jitter retry (`lib/driveClient.ts`), single-flight sync lock & DB size logging (`lib/driveIndex.ts`), and harden `.dockerignore`
- [x] Smoke-test standalone `.next/standalone/server.js` on `PORT=8080` (`GET /` 200, `/manifest.webmanifest` 200, `/api/v1/drive/tree` 200 unconfigured JSON, `/api/v1/proxy` SSRF 400) & pass Git hygiene audit (`0` forbidden files)
- [x] Run `npm run type-check`, `npm run lint -- --quiet` (`0` errors), `npm test` (`23/23`), and `npm run build` (`output: "standalone"`)
- [x] ~~Rotate the previously leaked Azure SAS token~~ *(Obsolete — Azure container permanently deleted and all Azure code/env vars removed)*
- [x] Create annotated safety tag (`pre-samadhaan-refactor` at `d1cce13`) and commit verified refactor on `feat/samadhaan-os-drive-cloud-run` *(local container tools skipped in favor of remote Cloud Build `gcloud builds submit`)*
- [ ] Verify Service Account `Viewer` ACL on `Medical_Files` and both Monthly Trackers (`AKROSS` & `DAVO`)
- [ ] Place `.env.local` and run live browser drill-down verification against real Drive data
- [ ] Push `feat/samadhaan-os-drive-cloud-run` to GitHub, build via `gcloud builds submit`, and deploy to Cloud Run (`asia-south1`, `--port=8080 --cpu=2 --memory=2Gi --timeout=300 --use-http2`)
- [ ] Verify GoDaddy CNAME `samadhaan` → `ghs.googlehosted.com` and `https://samadhaan.allianceindia.org`

---

## Change Log
- **2026-12-22 (Release Branch Prep):** Created annotated safety tag `pre-samadhaan-refactor` at `d1cce13` and committed all verified SAMADHAAN OS Option A Drive refactor, Azure decommissioning, White MoHFW Dashboard, distraction-free deep-dive, lint/test/build gates, and Cloud Run resilience changes locally on `feat/samadhaan-os-drive-cloud-run` (zero secrets/DBs staged; remote build via `gcloud builds submit`, no local Docker/Podman/Kiri needed).
- **2026-12-22 (Pass 4):** Added `fetchWithRetry()` capped exponential backoff + jitter in `lib/driveClient.ts`, single-flight `activeSyncPromise` lock + DB size logging in `lib/driveIndex.ts`, hardened `.dockerignore`, ran standalone `PORT=8080` smoke test (Docker/Podman/Kiri not installed locally), re-verified all 4 gates (`EXIT 0`), audited `git status` (`0` forbidden files; `68 files changed, 1490 insertions(+), 14693 deletions(-)`), and added full Cloud Build/Cloud Run rollout commands to `walkthrough.md`. Live `.env.local` Drive testing remains open (`.env.local` not present).
- **2026-12-22 (Pass 3 + Addendum):** Permanently decommissioned deprecated Azure Blob Storage across all routes/libs/env config, locked Google Drive API v3 as sole storage/streaming backend (blocking arbitrary external proxy URLs with HTTP 400), added URL-aware `normalizeGoogleResourceInput()` and `GOOGLE_DRIVE_EXCLUDED_FOLDERS` + `_`-prefix filtering, added hygiene tests asserting zero Azure remnants and zero hardcoded production IDs, and synced `walkthrough.md` + all 5 Source of Truth docs with the verified Drive/Sheets link registry and ACL checklist.
- **2026-12-22 (Pass 2):** Enforced distraction-free deep-dive (`depth >= 1` unmounts `KpiSummaryBar` as well as right-column analytics), deleted 7 orphaned legacy UI components (`DriveExplorer.tsx`, `DataQualityHeatmap.tsx`, `Sidebar.tsx`, `CompactTypewriterHeader.tsx`, `AllianceIndiaLogo.tsx`, `RocketOrbitAnimation.tsx`, `AsciiFireEffect.tsx`), hardened `.gitignore` for SQLite caches and credential JSONs, fixed all remaining ESLint errors to achieve `0` errors on `npm run lint -- --quiet`, and synced all 5 Source of Truth Markdown files. Note: `.env.local` was not present in `Files_transmitter/`, so live Google Drive browser testing remains queued.
- **2026-12-22 (Pass 1):** Cleaned 47 dead/bloat items, pruned `package.json`, hardened SQLite/SAS/Dockerfile/CSP, implemented 100% dynamic Google Drive Option A backend and White Standard Government Dashboard (`/`).
