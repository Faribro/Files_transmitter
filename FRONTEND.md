# Frontend & UI/UX Design Specification — SAMADHAAN OS

## 1. Visual Theme (White Standard Government Portal — MoHFW)
- **Background:** `#F4F6F9` (page canvas), `#FFFFFF` (cards & header).
- **Borders:** `1px solid #E2E8F0` (subtle slate dividers).
- **Primary Brand Color:** Deep Government Navy `#0B3C68`.
- **Folder Palette (`DriveFolderTile.tsx`):**
  - Folder Back / Top Tab: Warm Amber Gold `#FBC343` with dark navy text `#123B63`.
  - Folder Front Flap: Deep Navy `#0B3C68` / `#123B63` with crisp white label directly from Google Drive.
- **Status Accents:** Verified/Ready Emerald `#16A34A`, PDF Badge Soft Rose (`bg-rose-50 text-rose-700`), DICOM Badge Soft Teal (`bg-teal-50 text-teal-700`), Missing Queue Warm Amber.

## 2. Implemented Component Architecture
- **`TopHeader.tsx`:** Minimal white header (`h-16 border-b border-slate-200 bg-white`) with DNA emblem + `SAMADHAAN OS` on left (no subtitle, no search bar, no extra status pills) and manual Drive sync button, bell, settings, and user avatar on right.
- **`KpiSummaryBar.tsx`:** 4 equal-width cards (`Total CXR Conducted`, `Ready in Drive`, `PDF Reports (.pdf)`, `DICOM Scans (.dcm)`). **Rendered exclusively at `depth === 0` (`isRoot === true`).**
- **`DriveFolderTile.tsx`:** Full-bleed clickable Navy/Gold SVG folder silhouette (zero outer white card padding, zero Drive triangle logo). Top-left gold tab shows ONLY the live total file count; gold strip shows `{dcmCount} DCM • {pdfCount} PDF`; front flap shows the live Drive folder name. Mounts `RealisticFireBurnOverlay` (`durationMs={500}`) on click.
- **`UploadHeatmapCard.tsx`:** Dynamic chronological consistency grid rendered from live Drive buckets with working `<` and `>` slider buttons.
- **`MissingFilesCard.tsx`:** Dynamic per-root-folder split cards (`{name} MISSING`) with `.dcm` / `.pdf` counts and queue share progress bar. No Primary Root Causes section.
- **`TelemetryCard.tsx`:** SVG radial storage ring, live storage size, sync rate, broken links count, and Drive API v3 last-sync timestamp.
- **`SamadhaanDashboard.tsx`:** Orchestrates Root vs. Deep-Dive layouts and URL query state (`/?folderId=<id>`).

## 3. Verified `depth === 0` vs. `depth >= 1` Transition Behavior
- **At `depth === 0` (`isRoot === true`):**
  - Renders `TopHeader`, `KpiSummaryBar`, 2/3 left `EXPLORE DRIVE FILE ARCHIVE` with oversized `DriveFolderTile` SVGs, and 1/3 right column (`UploadHeatmapCard`, `MissingFilesCard`, `TelemetryCard`).
- **At `depth >= 1` (`isRoot === false`):**
  - **ALL dashboard widgets (`KpiSummaryBar`, `UploadHeatmapCard`, `MissingFilesCard`, `TelemetryCard`) are unmounted/hidden** for distraction-free browsing.
  - Renders **ONLY** `TopHeader`, the breadcrumb + `← Back` + `Batch Download ZIP` + `Grid | List` + `Sort` bar, full-width `DriveFolderTile` grid with `RealisticFireBurnOverlay`, and leaf `.pdf` / `.dcm` cards opening preserved `PdfReportViewer` and `DicomViewer`.
