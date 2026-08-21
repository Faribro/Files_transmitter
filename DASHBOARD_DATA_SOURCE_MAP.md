# Dashboard Data Source & Architecture Map V1.0

## 1. Complete Architecture & Lineage Flow

```mermaid
graph TD
    subgraph UI Layer
        DE[components/DriveExplorer.tsx]
        MM[components/MigrationMonitor.tsx]
        LSP[components/LiveStatsPanel.tsx]
        SHE[components/StorageHierarchyExplorer.tsx]
    end

    subgraph Data Contracts & Target Modules
        CM[lib/clinicalMetrics.ts]
        AT[lib/authoritativeTargets.ts]
    end

    subgraph API Routes Layer
        API_STAT[app/api/v1/stats/live/route.ts]
        API_MIG[app/api/v1/migration/status/route.ts]
        API_PAT[app/api/v1/patients/route.ts]
    end

    subgraph Storage & External Stores
        SQL[(SQLite: medical_migration.db)]
        AZ[(Azure Blob: containerprision)]
        GD[(Google Drive: Protected Source Assets)]
    end

    AT -->|Provides Authoritative Targets| CM
    CM -->|Types & Constants| API_STAT
    CM -->|Types & Constants| API_MIG
    CM -->|Types & Constants| DE

    API_MIG -->|Fetches Live Streaming State| AZ
    API_PAT -->|Queries Encounters & Assets| SQL
    
    DE -->|Consumes Screenings & Assets| AT
    MM -->|Consumes Live Status| API_MIG
    LSP -->|Consumes Global Totals| API_STAT
```

---

## 2. Component Responsibility Matrix

| Component | Target Data Grain | Source of Truth | Safeguards Against Conflation |
| :--- | :--- | :--- | :--- |
| **`DriveExplorer.tsx`** | Monthly Official Screenings & Scoped Assets | `lib/authoritativeTargets.ts` | Displays `Official screenings: X` and separates PDF/DICOM/ZIP breakdowns. |
| **`MigrationMonitor.tsx`** | Active Streaming Progress & Batch States | `/api/v1/migration/status` | Relies on typed `MonthlyClinicalMetrics`; zero `blobs/2` heuristics. |
| **`LiveStatsPanel.tsx`** | Global Jan–Jun Core Totals (80,708) | `/api/v1/stats/live` | Bounded to 80,708 core baseline; July supplemental strictly separated. |
| **`patients/route.ts`** | Linelist Encounter Studies | `patient_linelist` in SQLite | Scoped strictly to distinct `unique_id` and clinical facility. |
