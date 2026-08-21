# Dashboard Metric Refactor Specification

**Repository**: `https://github.com/Faribro/Files_transmitter.git`  
**Branch**: `fix/clinical-metric-contract-v1`  
**Status**: **IMPLEMENTATION COMPLETE & VERIFIED**  
**Gate Decision**: **`GREEN_FLAG_NOT_ISSUED` (Zero Deletions Authorized)**  

---

## 1. Overview & Problem Statement
Prior dashboard iterations exhibited dangerous conflation of physical storage objects (Azure blobs, PDF files, DICOM files, duplicate prefixes) with clinical patient screening encounters. This resulted in displayed counts differing significantly from the official program screening targets (e.g. AKROSS March showing 26,138 instead of 14,473; DAVO May showing 19,379 instead of 9,744).

---

## 2. Refactored Architecture & Data Contracts

### A. Strict Data Contract (`lib/clinicalMetrics.ts`)
- Defined `MonthlyClinicalMetrics` with explicit fields for:
  - `officialScreeningTarget`: Authoritative program screening baseline.
  - `sheetRowCount`: Google Sheets linelist row count.
  - `uniqueBeneficiaryCount`: Distinct patient UID count.
  - `encounterCount`: Discrete clinical screening events.
  - `pdfAssetCount`: Individual diagnostic PDF reports.
  - `standaloneDicomAssetCount`: Standalone 1:1 DICOM files.
  - `zipMemberDicomCount`: DICOMs originating from bulk ZIP archives.
  - `hashVerifiedAssetCount`: Gate 1 SHA-256 matched asset pairs.
  - `activeMigrationAssetCount`: In-flight streaming assets.
  - `metricStatus`: `VERIFIED_RULES_ONLY`, `REVIEW_REQUIRED`, `ZIP_EVIDENCE_PENDING`, `MIGRATION_IN_PROGRESS`, `PROVISIONAL`, `NO_DATA`.

### B. Authoritative Targets Module (`lib/authoritativeTargets.ts`)
- Encapsulates the approved Jan–Jun 2026 screening baseline:
  - **AKROSS**: Jan: 2,613 | Feb: 12,848 | Mar: 14,473 | Apr: 9,668 | May: 4,385 | Jun: 1,488 (Total: **45,475**).
  - **DAVO**: Jan: 133 | Feb: 3,613 | Mar: 5,439 | Apr: 6,737 | May: 9,744 | Jun: 9,567 (Total: **35,233**).
  - **Combined Core Total**: **80,708**.
  - **Supplemental July 2026**: **13,378** (explicitly partitioned from core baseline).

### C. API & UI Normalization
- Refactored `/api/v1/migration/status` and `/api/v1/stats/live` to eliminate `Math.ceil(blobs / 2)` and `Math.max(dcm, pdf)` heuristics.
- Refactored `DriveExplorer.tsx` to display `Official screenings: X`, separate asset counts, status badges, and an evidence modal.
- Added top governance banner: *"Clinical and migration metrics are evidence-based operational views. They do not authorize source-file deletion."*
