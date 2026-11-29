# Engineering log

## 2026-11-26 - Frontend consistency fixes (FIX 1-4)
- START_HASH: 0d94f8b4e08d860d494ae85f89453c7ccdb8380e
- FIX 1: frontend compose environment block passes SITE_ORIGIN, SESSION_IDLE_TIMEOUT_MS, SESSION_ABSOLUTE_TIMEOUT_MS, LOGIN_MAX_ATTEMPTS, LOGIN_WINDOW_MS, LOGIN_LOCKOUT_MS (added where missing: none); .env.example gets the same keys with placeholders (added: ['SITE_ORIGIN', 'SESSION_IDLE_TIMEOUT_MS', 'SESSION_ABSOLUTE_TIMEOUT_MS', 'LOGIN_MAX_ATTEMPTS', 'LOGIN_WINDOW_MS', 'LOGIN_LOCKOUT_MS']); stray comment removed. Env names read by code but not in the block: ['FRAME_ANCESTORS', 'NODE_ENV', 'REPLIT_DEV_DOMAIN'].
- FIX 2: removed the timestamp-based AuditTrailPage from components/ConsolePages.tsx; the route uses features/auditTrail/AuditTrailPage (highest id wins). Source-text test added.
- FIX 3: TimesheetGrid uses canResolveTimesheet (confirmed by grep: True); existing test kept.
- FIX 4: Salary catch blocks clear the success message (4 updated); AppShell navigation test (SUPERVISOR sees 4 pages, no admin pages) and Salary page tests (notice, error after success) added.
- Verification by the author of this change: none run (no repository or Docker access). Owner runs: npx tsc --noEmit, npm test, npm run build, then the manual browser pass.
- Open risks: the two new Salary tests and the AppShell test were never executed and may need small selector fixes; SITE_ORIGIN must match the browser address; throttle store is in memory.
## 2026-11-25 (second patch set)
START_HASH: <fill in: output of `git rev-parse HEAD` before copying these files>
Also replace the "<fill in>" START_HASH in the earlier 2026-11-25 entry with the hash recorded before the first patch set, if known.

Task 1 (compile/consistency): read-through only; no compiler was available when this was written. Constructor callers of ReconciliationService and AuditService must be grepped in the repo (not done here).
Task 2 (config): application.properties already binds every payroll.* key to the env vars docker-compose.yml passes, with no defaults. PayrollProperties now has @Validated and Bean Validation constraints, with @PositiveOrZero where 0 is legitimate. configuredDefaultTuningMatchesThePriorBehavior asserts the additional tuning and audit values.
Task 3 (parity): TimesheetService repeat-miss logic uses a double penalty and a step from payroll.tuning.repeat-miss-penalty-hours; at 1.0 it matches the old int logic. TimesheetServiceTest covers consecutive misses, penalty reduction and the floor at 0.
Task 4 (integrity): test_integrity_contracts.py gains a threshold test for score_batch (skipped when XGBoost is missing).

Open risks:
- Not compiled or run when written.
- Validation needs a Bean Validation provider on the erp classpath (spring-boot-starter-validation); the DTOs already use jakarta.validation, so it is probably present, but pom.xml was not seen.
- The new audit/tuning assertions assume the .env values match the previous defaults.
- Any env value that is 0 where a constraint requires > 0 now fails startup.

## 2026-11-26 Frontend T1 (split ConsolePages.tsx)
- START_HASH: aa534be3e67de9e69f9e171590333096b6b7eaad
- T1: ConsolePages.tsx split into src/features/{aiDashboard,fraudReview,roster,salaryProcessing,employeeMaster,deviceManagement,adminSettings,notPermitted}/<Page>.tsx plus src/features/shared/{page,PayrollConfigurationNotice}.tsx. Bodies copied verbatim by script; imports derived per file. ConsolePages.tsx is now a thin re-export; ConsolePages.reexports.test.ts added. PayrollConfigurationNotice stays on roster and salary pages.
- T2 (zod contract layer), T3 (ConfirmDialog, Toast), T4 (roster month filter, CSV export): not delivered yet.
- Verification by the author: none run (no repo or Docker access).
- Open risks: tests unexecuted; per-file imports are inferred by a script and tsc may report a missing or unused import that needs a one-line fix; selectors may need fixes.

## 2026-11-27 Frontend T2 (zod contract layer)
- START_HASH: aa534be3e67de9e69f9e171590333096b6b7eaad
- T2: src/lib/schemas.ts (zod schemas for employee, device, flag, punch, device dashboard, system integrity report, audit queue item, overtime record, ghost reconciliation, audit decision, timesheet, payroll period, payroll adjustment, payslip; passthrough objects; nullable only where the UI already treats a field as optional). apiClient.ts gains apiGetParsed(path, schema) and contractMismatchError: a shape mismatch raises ApiError("Unexpected response from the ERP", code CONTRACT_MISMATCH, status 502) whose details list the failing paths and are shown by ErrorPanel. useErpResource takes an optional schema argument. Compile-time check that each schema output stays assignable to lib/types.ts.
- Tests added: schemas.test.ts (valid and invalid payload per schema), apiClient.parsed.test.ts, use-erp-resource.test.tsx.
- Pages are wired to the schemas only when the script is run with --wire-pages (separate step).
- T3 (ConfirmDialog, Toast) and T4 (roster month filter, CSV export): not delivered yet.
- Verification by the author: none run against the repo (no repo or Docker access). Schemas and apiClient were type-checked and the two pure test files were run in a sandbox against zod 3.25 (v3 and v4 APIs) with a minimal vitest stand-in; vitest, the hook test, tsc on the project and the build were not run.
- Open risks: strict fields that the Java DTOs could send as null (Timesheet.attribution, approvalStatus, totalHours, missingOutPunch; OvertimeRecord numeric and text fields; AuditQueueItem fields) will show CONTRACT_MISMATCH on the page if the backend ever does; the details name the path. Selectors in the hook test may need fixes.

## 2026-11-28 Frontend T3 (ConfirmDialog, Toast)
- START_HASH: 70dfb6115bbbf69bf1ab9fe8e960c98073a7b487
- T3: components/ui/ConfirmDialog.tsx (alert dialog on the existing Modal; focus trapped, Escape and Cancel dismiss, focus starts on Cancel and returns to the trigger), components/ui/Toast.tsx (ToastProvider inside Providers, useToast, polite live region; success toasts auto-dismiss after UI_TOAST_DURATION_MS, errors use role=alert and stay until dismissed), Modal.tsx gained focus trap, role and aria-describedby, lib/focusTrap.ts.
- Confirm before: Close period (salary), Reject overtime (OvertimeApprover, used by fraud review and salary), Reject timesheet (TimesheetGrid). Inline Feedback on the roster, salary and fraud-review pages replaced by toasts; employee and device pages still use Feedback.
- New env key UI_TOAST_DURATION_MS (compose, .env.example, config.ts). Toast styles appended to globals.css (variables only).
- Tests: focusTrap, ConfirmDialog, Toast, OvertimeApprover, TimesheetGrid (extended), SalaryProcessingPage (replaced), MonthlyRosterPage.actions.
- T4 (roster month filter, CSV export): not delivered yet.
- Verification by the author: none run against the repo (no repo or Docker access). Syntax parse of all files, focus-trap logic in Node, and a server-render smoke test of the components in a sandbox; tsc on the project, vitest and the build were not run.
- Open risks: tests unexecuted, selectors may need fixes; focus behaviour is untested in a browser; stacked toasts are not capped.

## 2026-11-28 Frontend T2 wiring (schemas on pages)
- START_HASH: fa2929de8f4402bcd5e06a27052997c39dfea4f8
- Passed the zod schemas from lib/schemas.ts to useErpResource and apiGetParsed in src/features/** (files: frontend/src/features/aiDashboard/AiDashboardPage.tsx, frontend/src/features/auditTrail/AuditTrailPage.tsx, frontend/src/features/deviceManagement/DeviceManagementPage.tsx, frontend/src/features/employeeMaster/EmployeeMasterPage.tsx, frontend/src/features/fraudReview/FraudReviewPage.tsx, frontend/src/features/roster/MonthlyRosterPage.tsx, frontend/src/features/salaryProcessing/SalaryProcessingPage.tsx).
- Pages now show 'Unexpected response from the ERP' (CONTRACT_MISMATCH) with the failing field path if the ERP shape differs.
- Verification by the author: none run against the repo (no repo or Docker access). Syntax parse of all files, focus-trap logic in Node, and a server-render smoke test of the components in a sandbox; tsc on the project, vitest and the build were not run.
- Open risks: tests unexecuted, selectors may need fixes; focus behaviour is untested in a browser; stacked toasts are not capped.

## 2026-11-29 Frontend T4 (roster month filter, CSV export)
- START_HASH: 8b393b8782d365c1452c0d3c82e08e93c9478e84
- T4: MonthlyRosterPage gets a Month select (YYYY-MM from the data, plus an All months option; default is the current month in the configured time zone; filters client-side by shiftDate) and an Export CSV button for the filtered rows. Pure functions in src/features/roster: rosterMonth.ts (currentMonth, monthOf, filterByMonth, monthOptions) and rosterCsv.ts (csvCell, rosterCsv, rosterFilename); downloadFile.ts saves a Blob with a UTF-8 byte-order mark.
- CSV rules: quotes doubled, cells with comma, quote or line break are quoted, CRLF line breaks, text cells starting with = + - @ tab or CR get a leading single quote; numbers and booleans are untouched; statuses are exported as raw ERP values.
- Tests: rosterMonth, rosterCsv, MonthlyRosterPage.filter (new); MonthlyRosterPage.test and MonthlyRosterPage.actions updated to pick the month of their data first.
- Verification by the author: none run against the repo (no repo or Docker access). The 18 pure-function tests were run in a sandbox with a minimal vitest stand-in; syntax parse of all files. tsc on the project, vitest, the build and the browser were not run.
- Open risks: tests unexecuted, selectors may need fixes; the page opens on the current month, so data from earlier months is hidden until another month or All months is chosen.
