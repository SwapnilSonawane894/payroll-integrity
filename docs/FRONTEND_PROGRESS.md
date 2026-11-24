# Frontend Progress Tracker

Updated: 2026-11-24

## Summary

| Metric | Value |
|--------|-------|
| DONE | 0 |
| PARTIAL | 0 |
| TODO | 42 |
| BLOCKED | 3 |
| OUT-OF-SCOPE | 0 |
| **Percent** | **0%** (DONE / (total - out-of-scope) = 0/45) |

## Layers

### L0 Config

| ID | Item | Status | Evidence | Owner-verified |
|----|------|--------|----------|----------------|
| L0-1 | .env.example with all env vars, no secret values | TODO | | |
| L0-2 | All config through lib/config.ts and env | TODO | | |
| L0-3 | No hardcoded URLs, ports, locale, currency, timezone, intervals, thresholds, colours | TODO | | |

### L1 Platform/security

| ID | Item | Status | Evidence | Owner-verified |
|----|------|--------|----------|----------------|
| L1-1 | error.tsx global error boundary | TODO | | |
| L1-2 | loading.tsx global loading state | TODO | | |
| L1-3 | not-found.tsx 404 page | TODO | | |
| L1-4 | NotPermittedPage wired into app | TODO | | |
| L1-5 | /api/health endpoint (no auth, no secrets) | TODO | | |
| L1-6 | Security headers in next.config (CSP, frame-ancestors none, nosniff, Referrer-Policy) | TODO | | |
| L1-7 | Session idle/absolute timeout from env | TODO | | |
| L1-8 | Proxy POST checks Origin/Host against site origin | TODO | | |
| L1-9 | Login throttling per username+IP, limits from env | TODO | | |

### L2 API contract

| ID | Item | Status | Evidence | Owner-verified |
|----|------|--------|----------|----------------|
| L2-1 | lib/api/routes central route definitions | TODO | | |
| L2-2 | lib/api/errors central error types | TODO | | |
| L2-3 | Zod schemas for every response validated at boundary | TODO | | |
| L2-4 | Fixtures recorded as JSON for contract tests | TODO | | |
| L2-5 | Login drops unknown roles, fails only if none of ADMIN/SUPERVISOR remain | TODO | | |

### L3 Data access

| ID | Item | Status | Evidence | Owner-verified |
|----|------|--------|----------|----------------|
| L3-1 | useErpMutation with invalidation | TODO | | |
| L3-2 | Central query keys | TODO | | |
| L3-3 | Pause polling when tab is hidden | TODO | | |

### L4 Features

| ID | Item | Status | Evidence | Owner-verified |
|----|------|--------|----------|----------------|
| L4-1 | Roster: month picker, employee x date grid, filters, CSV export | TODO | | |
| L4-2 | Salary: confirm before close/reconcile, per-period ledger, printable payslip, CSV export | TODO | | |
| L4-3 | Employees: search, edit via upsert, validation matching backend limits | TODO | | |
| L4-4 | Devices: name/location edit; live status if proposed endpoint exists | BLOCKED | Needs GET /api/devices/{sn}/status (PROPOSED) | |
| L4-5 | Audit trail: filter by target type, supervisor, decision; export | TODO | | |
| L4-6 | Fraud review: detail drawer with feature vector and mlExplainability, pending timesheets alongside overtime | TODO | | |
| L4-7 | Dashboard: device filter, last-refresh indicator, cold-start/trained model state | TODO | | |
| L4-8 | TimesheetGrid resolve only for PENDING_SUPERVISOR_APPROVAL | TODO | | |
| L4-9 | AuditTrail "latest governs" by highest id, not timestamp | TODO | | |
| L4-10 | Login page shows "ERP starting" state and retries | TODO | | |

### L5 UI kit

| ID | Item | Status | Evidence | Owner-verified |
|----|------|--------|----------|----------------|
| L5-1 | DataTable (sort, filter, paginate) | TODO | | |
| L5-2 | FormField with validation | TODO | | |
| L5-3 | ConfirmDialog | TODO | | |
| L5-4 | Toast (aria-live) | TODO | | |
| L5-5 | Badge | TODO | | |
| L5-6 | MonthPicker/DateRange | TODO | | |
| L5-7 | Tabs | TODO | | |
| L5-8 | Skeleton | TODO | | |
| L5-9 | Keyboard and a11y tests | TODO | | |
| L5-10 | Chart colours from CSS variables | TODO | | |
| L5-11 | Use Tailwind consistently or remove it | TODO | | |

### L6 Routes/shell

| ID | Item | Status | Evidence | Owner-verified |
|----|------|--------|----------|----------------|
| L6-1 | App pages become thin imports from features/ | TODO | | |
| L6-2 | Route groups and _components stay valid | TODO | | |

### L7 Cross-cutting

| ID | Item | Status | Evidence | Owner-verified |
|----|------|--------|----------|----------------|
| L7-1 | Payroll banner on all payroll pages | TODO | | |
| L7-2 | Loading/empty/error states on every list/table | TODO | | |

### L8 Quality

| ID | Item | Status | Evidence | Owner-verified |
|----|------|--------|----------|----------------|
| L8-1 | Coverage thresholds in vitest.config.ts | TODO | | |
| L8-2 | Component tests for every page (msw, shapes from Java DTOs) | TODO | | |
| L8-3 | Playwright e2e + axe checks (OWNER-RUN scripts) | TODO | | |
| L8-4 | .github/workflows/frontend.yml | TODO | | |
| L8-5 | Regression test: login drops unknown roles | TODO | | |
| L8-6 | Regression test: TimesheetGrid resolve gating | TODO | | |
| L8-7 | Regression test: audit trail latest-by-id | TODO | | |
| L8-8 | Regression test: proxy Origin/Host check | TODO | | |
| L8-9 | Regression test: login throttling | TODO | | |
| L8-10 | Regression test: chart colours from CSS variables | TODO | | |

### L9 Delivery

| ID | Item | Status | Evidence | Owner-verified |
|----|------|--------|----------|----------------|
| L9-1 | Production Dockerfile (multi-stage, standalone, non-root, healthcheck) | TODO | | |
| L9-2 | compose profile frontend-prod | TODO | | |
| L9-3 | dev service uses npm ci (fix peer conflicts) | TODO | | |
| L9-4 | docs/FRONTEND_ARCHITECTURE.md | TODO | | |
| L9-5 | README frontend section | TODO | | |
| L9-6 | docs/DEMO_SCRIPT.md update | TODO | | |
| L9-7 | PROPOSED: springdoc OpenAPI | BLOCKED | Backend change | |
| L9-8 | PROPOSED: GET /api/devices/{sn}/status | BLOCKED | Backend change | |
| L9-9 | PROPOSED: optional query params on GET /api/timesheets | BLOCKED | Backend change | |
