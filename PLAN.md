# Phased Implementation Plan — SAMADHAAN OS

## Phase 1: Repo Cleanup, Cloud Run Readiness & Security Hardening
- **Status:** Done
- **Summary:** Removed 47 dead files/bloat items (including `88.99 MB` `patientsData.json`) and 7 orphaned legacy UI components; pruned `package.json` and added `google-auth-library` + `@types/better-sqlite3`; created `lib/db.ts` and `lib/env.ts`; removed all hardcoded `/home/azureuser` paths, `WAL` pragmas on read-only handles, `sqlite3` CLI calls, and hardcoded Azure SAS tokens (including client pages); updated `Dockerfile` (`PORT=8080`), `next.config.ts` CSP, `.env.example`, and `.gitignore`.

## Phase 2: 100% Dynamic Google Drive Option A Engine
- **Status:** Done
- **Summary:** Implemented `lib/driveClient.ts`, `lib/driveIndex.ts`, `lib/driveStreamProxy.ts`, `GET /api/v1/drive/tree`, `POST /api/v1/drive/sync`, and Drive streaming/ZIP support in `/api/v1/files/dicom`, `/api/v1/files/pdf`, and `/api/v1/files/download-batch`.

## Phase 3: White Government Dashboard & Distraction-Free Deep-Dive
- **Status:** Done
- **Summary:** Built `TopHeader.tsx`, `KpiSummaryBar.tsx`, `DriveFolderTile.tsx` (full-bleed Navy/Gold SVG + 500ms `RealisticFireBurnOverlay`), `UploadHeatmapCard.tsx`, `MissingFilesCard.tsx`, `TelemetryCard.tsx`, and `SamadhaanDashboard.tsx` (hiding all KPI/analytics widgets at `depth >= 1`).

## Phase 4: Code Verification Complete & Cloud Run Rollout (`asia-south1`, Cloud Build)
- **Status:** Ready
- **Summary:** Code refactor, Azure decommissioning, resilience hardening, standalone `PORT=8080` smoke test, 4 quality gates (`type-check=0`, `lint --quiet=0`, `test=0`, `build=0`), safety tag (`pre-samadhaan-refactor`), and local release-branch commit (`feat/samadhaan-os-drive-cloud-run`) are **Done**. Remaining cutover steps: grant Service Account `Viewer` ACL on `Medical_Files` & Monthly Trackers, place `.env.local` for live Drive browser testing, push to GitHub, build remotely via `gcloud builds submit` (no local Docker/Podman/Kiri required), deploy to Cloud Run (`asia-south1`, `--port=8080 --cpu=2 --memory=2Gi --timeout=300 --use-http2`), and map `samadhaan.allianceindia.org` CNAME → `ghs.googlehosted.com`.
