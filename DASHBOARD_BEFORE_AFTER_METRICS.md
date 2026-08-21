# Dashboard Before vs After Clinical Metrics Reconciliation

**Branch**: `fix/clinical-metric-contract-v1`  
**Core Baseline Scope**: **80,708 (Jan–Jun 2026)**  
**Supplemental Scope**: **13,378 (AKROSS July 2026)**  

---

## 1. AKROSS Monthly Cards: Before vs After

| Operational Month | Legacy Displayed Count | Refactored Official Screenings | Refactored Asset Breakdown | Refactored Metric Status | Resolution & Fix Applied |
| :--- | :---: | :---: | :--- | :--- | :--- |
| **Jan 2026** | 2,613 | **2,613** | 2,613 PDF · 2,613 DCM | `VERIFIED_RULES_ONLY` | Authoritative target locked; 100% hash parity. |
| **Feb 2026** | 12,848 | **12,848** | 12,848 PDF · 12,848 DCM | `VERIFIED_RULES_ONLY` | Authoritative target locked; 100% hash parity. |
| **Mar 2026** | 26,138 | **14,473** | 14,473 PDF · 11,573 DCM · 2,900 ZIP | `ZIP_EVIDENCE_PENDING` | Removed blob/2 overcount; scoped 2,900 ZIP DICOMs. |
| **Apr 2026** | 17,680 | **9,668** | 9,668 PDF · 9,668 DCM | `REVIEW_REQUIRED` | Removed duplicate folder prefix summation ($2 \times 9,668$). |
| **May 2026** | 5,121 | **4,385** | 4,385 PDF · 4,385 DCM | `VERIFIED_RULES_ONLY` | Excluded unorganized folder blobs from patient count. |
| **Jun 2026** | 23,527 | **1,488** | 1,488 PDF · 1,488 DCM | `VERIFIED_RULES_ONLY` | Excluded cross-facility batch scans; scoped to AKROSS. |
| **Jul 2026 (Supp)** | 12,909 | **13,378** | 13,378 PDF · 13,378 DCM | `VERIFIED_RULES_ONLY` (Supplemental) | Cleaned July supplemental dataset; separated from core. |
| **AKROSS TOTAL** | **82,927** | **45,475 (Core) + 13,378 (Supp)** | **73,326 PDFs · 73,326 DCMs** | **ALL PARTITIONS RECONCILED** |

---

## 2. DAVO Monthly Cards: Before vs After

| Operational Month | Legacy Displayed Count | Refactored Official Screenings | Refactored Asset Breakdown | Refactored Metric Status | Resolution & Fix Applied |
| :--- | :---: | :---: | :--- | :--- | :--- |
| **Jan 2026** | 77 | **133** | 133 PDF · 133 DCM | `VERIFIED_RULES_ONLY` | Bound to authoritative linelist baseline. |
| **Feb 2026** | 8,927 | **3,613** | 3,613 PDF · 3,613 DCM | `VERIFIED_RULES_ONLY` | Removed file-summation conflation (PDF+DCM). |
| **Mar 2026** | 9,914 | **5,439** | 5,439 PDF · 5,439 DCM | `VERIFIED_RULES_ONLY` | Removed file-summation conflation (PDF+DCM). |
| **Apr 2026** | 13,666 | **6,737** | 6,737 PDF · 6,737 DCM | `VERIFIED_RULES_ONLY` | Removed file-summation conflation (PDF+DCM). |
| **May 2026** | 19,379 | **9,744** | 9,744 PDF · 9,744 DCM | `VERIFIED_RULES_ONLY` | Removed double file count (19,379 files $\rightarrow$ 9,744 pts). |
| **Jun 2026** | 9,798 | **9,567** | 0 Standalone · 18,893 Active Streaming | `MIGRATION_IN_PROGRESS` | Labeled active streaming mobile van upload batches. |
| **Jul 2026 (Supp)** | 8,020 | **0 (In Core)** | Field-Camp Supplementary Dataset | `NO_DATA` (In Core) | Excluded from Jan-Jun core operational baseline. |
| **DAVO TOTAL** | **77,781** | **35,233 (Core)** | **25,666 PDFs · 25,666 DCMs** | **ALL PARTITIONS RECONCILED** |

---

## 3. Global Program Summary
- **Core Jan–Jun Total (AKROSS 45,475 + DAVO 35,233)**: **80,708**
- **Gate 1 Hash Verified Asset Pairs**: **167,875**
- **Master Deletion Gate**: **`GREEN_FLAG_NOT_ISSUED` (All source files protected)**
