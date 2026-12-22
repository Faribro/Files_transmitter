# Product Requirements Document (PRD) — SAMADHAAN OS

## 1. Overview & Vision
**SAMADHAAN OS** (HHXR-TB Engine) is the Operational Command Center and Clinical File Explorer for the **India HIV/AIDS Alliance**, supporting the National TB Elimination Programme (NTEP). It provides real-time oversight, reconciliation, and deep-dive access to Chest X-Ray DICOM (`.dcm`) scans and AI-generated clinical PDF (`.pdf`) reports stored in Google Drive.

## 2. Core Objectives
1. **Standard Government Light Theme Root Dashboard (`depth === 0`):** Clean, high-contrast white institutional UI displaying 4 live KPI cards:
   - `Total CXR Conducted`
   - `Ready in Drive` (Matched + Extras)
   - `PDF Reports (.pdf)`
   - `DICOM Scans (.dcm)`
2. **100% Dynamic Zero-Hardcoding Google Drive Option A Engine:** Every folder name, month bucket, date bucket, file count, `.dcm`/`.pdf` split, storage size, and breadcrumb is computed live from Google Drive API v3 (`GOOGLE_DRIVE_ROOT_FOLDER_ID`), which is the **sole authoritative storage and streaming backend** (legacy Azure Blob Storage is permanently decommissioned). Adding, renaming, moving, or deleting folders in Google Drive reflects immediately with zero code changes. `_`-prefixed folders (`_QUARANTINE_*`, `_AUTOMATION_TEST`) and names in `GOOGLE_DRIVE_EXCLUDED_FOLDERS` (e.g., `Partner Migration Schedules`) are excluded from clinical Ready counts and root tiles by default. Newly added folders without a configured tracker baseline gracefully display live Drive-only counts (`hasTargetBaseline: false`).
3. **Distraction-Free Folders-Only Deep-Dive (`depth >= 1`):**
   - **Level 0 (Root):** Full 2/3 left (`EXPLORE DRIVE FILE ARCHIVE` with full-bleed Navy/Gold folder SVG tiles, zero outer white card padding, zero Drive triangle logo, top-tab live total count without the word `"TOTAL"`) + 1/3 right (`UploadHeatmapCard` with `< >` slider, `MissingFilesCard` without Primary Root Causes, `TelemetryCard`).
   - **Levels 1–4 (`depth >= 1`):** **ALL** dashboard widgets (`KpiSummaryBar`, `UploadHeatmapCard`, `MissingFilesCard`, `TelemetryCard`) are unmounted/hidden — rendering **ONLY** `TopHeader`, the clean breadcrumb + `← Back` + `Batch Download ZIP` + `Grid | List` + `Sort` bar, full-width `DriveFolderTile` grid with `RealisticFireBurnOverlay` (`500ms`), and leaf `.pdf` / `.dcm` cards opening `PdfReportViewer` and `DicomViewer`.
4. **Folder-Burn Transition Effect:** Clicking any folder triggers `RealisticFireBurnOverlay` (`durationMs={500}`) while prefetching `/api/v1/drive/tree?folderId=<id>` in parallel before transitioning.

## 3. Acceptance Criteria
- [x] Root view (`depth === 0`) renders 4 live KPI cards, oversized full-bleed Navy/Gold folder SVG tiles, `< >` heatmap slider, clean Missing Files Breakdown (no Primary Root Causes), and Telemetry card.
- [x] Deep-dive views (`depth >= 1`) hide all KPI/analytics cards for distraction-free folder browsing with `← Back`, dynamic breadcrumbs, `Batch Download ZIP`, and URL history sync (`/?folderId=<id>`).
- [x] Clicking any folder triggers the `500ms` burn animation and drills down cleanly through dynamic Drive levels into separated `.pdf` and `.dcm` cards opening `PdfReportViewer` and `DicomViewer`.
- [x] Zero hardcoded SAS tokens, `/home/azureuser` paths, or `sqlite3` CLI shell calls remain anywhere in `app/` or `lib/`.
- [ ] Live production deployment runs on Google Cloud Run (`asia-south1`) at `https://samadhaan.allianceindia.org`.

## 4. Strict Non-Goals
- **No Drive Mutations:** Zero deletions, renames, or moves of any Google Drive archive files.
- **No Static JSON Fallbacks for Live Counts:** Live folder counts do not rely on the removed `88.99 MB` `patientsData.json`.
- **No Unapproved UI Clutter:** No top search bar, no `Live Clinical CXR Stream`, no `Active Facilities` card, no `Live Drive Sync Activity Log`, and no `Primary Root Causes` list.
- **No Inmate PII Leakage:** Never expose raw storage SAS tokens or unauthenticated direct blob URLs to the browser.
