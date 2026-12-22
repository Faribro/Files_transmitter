# Architecture & Technical Specifications — SAMADHAAN OS

## 1. Tech Stack
- **Framework:** Next.js `16.2.9` App Router (`output: "standalone"`), React `19.2.4`, TypeScript `5`.
- **Styling & Motion:** Tailwind CSS `4`, Framer Motion, HTML5 Canvas (`RealisticFireBurnOverlay.tsx`).
- **Google Drive Option A (Sole Storage & Streaming Layer):** Lightweight `google-auth-library` (`^9.15.1`) + native `fetch` to Google Drive REST API v3 (`drive.readonly`), backed by an isolated local SQLite index cache (`DRIVE_INDEX_DB_PATH` / `/tmp/drive_index.db`). Legacy Azure Blob Storage (`storageaccountprision.blob.core.windows.net`) is permanently decommissioned.
- **Legacy Compatibility:** `better-sqlite3` (`^12.11.1`) read-only singleton (`lib/db.ts`) reading `MEDICAL_DB_PATH` (`/tmp/medical_migration.db`), returning `null` gracefully when not mounted on Cloud Run.
- **Hosting:** Google Cloud Run (`asia-south1` – Mumbai), `PORT=8080`, `--use-http2`, `--memory=2Gi`, custom domain `samadhaan.allianceindia.org` via GoDaddy CNAME → `ghs.googlehosted.com`.

## 2. Implemented Repository Structure (Key Paths)
```text
app/
├── page.tsx                              # Root SAMADHAAN OS Dashboard (SamadhaanDashboard)
├── akross/page.tsx                       # Smart dynamic deep-link to AKROSS folder
├── davo/page.tsx                         # Smart dynamic deep-link to DAVO folder
├── patient/[id]/page.tsx                 # Patient detail page (same-origin proxy URLs only)
├── share/patient/[filename]/page.tsx     # Shared patient page (same-origin proxy URLs only)
└── api/v1/
    ├── drive/
    │   ├── tree/route.ts                 # GET /api/v1/drive/tree?folderId=<id>&includeQuarantine=false
    │   └── sync/route.ts                 # POST /api/v1/drive/sync?full=true|false
    ├── files/
    │   ├── dicom/route.ts                # Drive-only DICOM proxy (?driveFileId= | ?patient_id= | ?filename=)
    │   ├── pdf/route.ts                  # Drive-only PDF proxy (?driveFileId= | ?patient_id= | ?filename=)
    │   ├── download-batch/route.ts       # Level-0 streaming ZIP (100% Google Drive API v3)
    │   └── manifest/route.ts             # Drive-indexed manifest & CSV resolution
    ├── patients/
    │   ├── route.ts                      # Patient collection API (via lib/db.ts)
    │   └── [id]/
    │       ├── route.ts                  # Single patient record API (no raw SAS URLs)
    │       └── extracted-report/route.ts # Parameterized better-sqlite3 report API
    ├── proxy/route.ts                    # Same-origin Drive-only proxy (SSRF external URLs rejected HTTP 400)
    ├── migration/status/route.ts         # Legacy migration status endpoint
    └── stats/live/route.ts               # Legacy live stats endpoint
components/
├── SamadhaanDashboard.tsx                # Unified dashboard & distraction-free deep-dive shell
├── TopHeader.tsx                         # Minimal white header + manual Drive sync button
├── KpiSummaryBar.tsx                     # 4-card Root KPI row (hidden at depth >= 1)
├── DriveFolderTile.tsx                   # Full-bleed Navy/Gold folder SVG + 500ms burn overlay
├── UploadHeatmapCard.tsx                 # Dynamic monthly consistency heatmap + < > slider
├── MissingFilesCard.tsx                  # Dynamic per-root-folder missing split cards
├── TelemetryCard.tsx                     # Radial storage gauge & Drive API v3 telemetry
├── RealisticFireBurnOverlay.tsx          # Canvas fire-burn folder transition
├── DicomViewer.tsx                       # Preserved in-app DICOM (.dcm) viewer
├── PdfReportViewer.tsx                   # Preserved in-app PDF (.pdf) report viewer
├── PatientDetailModal.tsx                # Preserved patient detail modal
└── RecordCard.tsx                        # Preserved clinical study card
lib/
├── db.ts                                 # Shared read-only SQLite singleton (no WAL)
├── env.ts                                # Centralized env accessors (zero hardcoded secrets)
├── driveClient.ts                        # Live Drive API v3 client + test adapter hook
├── driveIndex.ts                         # Isolated /tmp/drive_index.db BFS & Changes cache
├── driveStreamProxy.ts                   # Authenticated Range-capable Drive binary proxy
├── serverFileResolver.ts                 # Legacy clinical file resolver (env-only SAS)
├── clinicalFileContract.ts               # Clinical file contract helpers
├── authoritativeTargets.ts               # Baseline targets referenced by tests
├── clinicalMetrics.ts                    # Metric helpers referenced by tests
├── patientViewModel.ts                   # Patient view model mapper
└── api.ts                                # Same-origin API URL helper
tests/
├── driveOptionA.test.mjs                 # Security hygiene, math & dynamic folder tree tests
├── clinicalFileContract.test.mjs         # Contract tests
├── clinicalMetrics.test.mjs              # Metrics tests
└── patientCardFlow.test.mjs              # Patient card flow tests
```

## 3. Environment Variables (`.env.example` — URL-Aware via `normalizeGoogleResourceInput()`)
- `GOOGLE_DRIVE_ROOT_FOLDER_ID`: Root Google Drive folder URL or ID crawled dynamically.
- `GOOGLE_DRIVE_SERVICE_ACCOUNT_JSON`: Optional JSON key string (omit on Cloud Run to use ADC).
- `GOOGLE_DRIVE_EXCLUDED_FOLDERS`: Optional comma-separated non-clinical folder names hidden alongside all `_`-prefixed folders (e.g., `Partner Migration Schedules`).
- `GOOGLE_TRACKER_SHEET_IDS`: Optional comma-separated Tracker Sheet URLs or `PARTNER=<url>` mappings for live `Overall Summary` baseline sync.
- `GOOGLE_MASTER_REGISTER_SHEET_IDS`: Optional comma-separated Master Register Sheet URLs or `PARTNER=<url>` mappings for metadata enrichment.
- `DRIVE_SYNC_INTERVAL_MS`: Incremental Drive Changes API TTL in ms (default `900000`).
- `DRIVE_INDEX_DB_PATH`: Isolated SQLite cache path (default `/tmp/drive_index.db`).
- `MEDICAL_DB_PATH`: Optional legacy read-only SQLite metadata path (default `/tmp/medical_migration.db`).

### Verified Google Drive & Sheets Resource Map (Reference Only — Never Hardcoded)
| Role | Link |
|---|---|
| Primary Archive Root (`Medical_Files`) | https://drive.google.com/drive/folders/16w_kpgyo18Q2CyS_-txNXsD9EIlTx6pg |
| Parent Shared Directory | https://drive.google.com/drive/folders/1LgZotZbkx9Pz5kiVndhX_A1tj4TV_0fH |
| AKROSS Partner Archive | https://drive.google.com/drive/folders/1QSZKIwLjFxDwhdRxxflrMxeStRY35-ae |
| DAVO Partner Archive | https://drive.google.com/drive/folders/1bJmHRYlEtsMzixBkeYyUkI2AFgFhRYE4 |
| AKROSS Monthly Tracker | https://docs.google.com/spreadsheets/d/1lS44uoBpsGiacVmmSHc-CNau7jFDTN3DnXaskQIA4k4/edit |
| DAVO Monthly Tracker | https://docs.google.com/spreadsheets/d/14Yays3VMEgaGTelpjzHf3BwLNWbg7ppGiWms75Btm1k/edit |
| AKROSS Master Register | https://docs.google.com/spreadsheets/d/1Hf1KbBwpX1Itt5mq6JJomXK5k6o_qv-g2iU-T-p9m1o/edit |
| DAVO Master Register | https://docs.google.com/spreadsheets/d/1HfBBwSzteXkwY56piOI4blLFwopaUDTVYl31XxbnFZI/edit |
| Governance References | Discrepancy Report (`1KSEgmZENC6F6aULXttd_WhX6VGc-UCTzZWeHMYjom_c`), Cross-Audit (`1HSstB2wTBFkyRzFugYL2NUFPPG91Wz2QlNi5rE5KDwY`) |

## 4. Cloud Run & Security Hardening
- **Removed Bloat:** Deleted 47 dead files (`88.99 MB` `patientsData.json`, legacy pages, orphaned infra/docs) plus 7 zero-importer legacy UI components (`DriveExplorer.tsx`, `DataQualityHeatmap.tsx`, `Sidebar.tsx`, `CompactTypewriterHeader.tsx`, `AllianceIndiaLogo.tsx`, `RocketOrbitAnimation.tsx`, `AsciiFireEffect.tsx`).
- **Security:** Zero hardcoded SAS tokens, zero `/home/azureuser` paths, zero `sqlite3` CLI `execSync` calls, zero `WAL` pragma on read-only handles. `.gitignore` excludes `.env*` (except `!.env.example`), `*.db`, `*.db-wal`, `*.db-shm`, and service account JSON keys.
- **Container, Resilience & CSP:** `Dockerfile` uses `node:20-bookworm-slim` (glibc for `better-sqlite3`), `PORT=8080`, `EXPOSE 8080`, unprivileged `nextjs` user, no Docker `HEALTHCHECK`. `.dockerignore` excludes `.env*`, `*.db*`, credential JSONs, `.next`, `node_modules`, `.git`, `tests`, and docs. `lib/driveClient.ts` retries transient HTTP `429`/`403` rate-limit/`5xx` responses with capped exponential backoff + jitter (`maxRetries=4`). `lib/driveIndex.ts` enforces a single-flight `activeSyncPromise` lock and logs crawl timing + `drive_index.db` size on sync completion. Standalone `PORT=8080` smoke test verified (`GET /` 200, `/manifest.webmanifest` 200, `/api/v1/drive/tree` 200, SSRF proxy 400). `next.config.ts` enforces `frame-ancestors 'self' https://samadhaan.allianceindia.org;`.
