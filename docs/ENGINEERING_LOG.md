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

## 2026-12-03 - Monthly salary profiles (apply_wp.py)
START_HASH: a908f2ccabbd2e7ee3418b717ce2418b76b86678
Added an optional per-employee MONTHLY salary mode next to the existing HOURLY mode.
- MonthlySalaryCalculator holds the monthly arithmetic; PayrollService sets regularMinutes from paid days for
  MONTHLY employees so the ledger stays the source for CLOSED periods; PayslipController derives both branches
  from regular minutes.
- Employee/EmployeeDTO/PayslipDTO gained the contract fields; PayrollProperties gained monthly and attendance
  settings with validation; application.properties, docker-compose.yml and .env.example gained the new variables.
- All new rates and thresholds are placeholders pending the company policy and the accountant.
Files (from this script): .env.example, docker-compose.yml, erp-service/src/main/java/com/omvsab/erp/config/PayrollProperties.java, erp-service/src/main/java/com/omvsab/erp/controller/EmployeeController.java, erp-service/src/main/java/com/omvsab/erp/controller/PayslipController.java, erp-service/src/main/java/com/omvsab/erp/dto/EmployeeDTO.java, erp-service/src/main/java/com/omvsab/erp/dto/PayslipDTO.java, erp-service/src/main/java/com/omvsab/erp/model/Employee.java, erp-service/src/main/java/com/omvsab/erp/service/MonthlySalaryCalculator.java, erp-service/src/main/java/com/omvsab/erp/service/PayrollService.java, erp-service/src/main/resources/application.properties, erp-service/src/test/java/com/omvsab/erp/config/PayrollPropertiesStartupTest.java, erp-service/src/test/java/com/omvsab/erp/controller/PayslipControllerMonthlyTest.java, erp-service/src/test/java/com/omvsab/erp/dto/EmployeeDtoValidationTest.java, erp-service/src/test/java/com/omvsab/erp/service/MonthlySalaryCalculatorTest.java, erp-service/src/test/java/com/omvsab/erp/service/MonthlySalaryStructureCsvTest.java, erp-service/src/test/java/com/omvsab/erp/service/PayrollServiceMonthlyTest.java
Open risks:
- Written without compiling or running tests.
- The salary sheet CSV (erp-service/src/test/resources/payroll_salary_structures.csv) is supplied by the owner;
  rows with employer ESIC > 0 but employee ESIC = 0 are counted and printed, not asserted.
- MONTHLY employees with no timesheet rows in a period get no payable row (same as HOURLY).
- Every erp run and mvn test now needs the new environment variables.

## 2026-12-04 - Shift grouping by window (apply_shift.py)
START_HASH: a908f2ccabbd2e7ee3418b717ce2418b76b86678
TASK S: TimesheetService now groups punches into shifts by window instead of a fixed cutoff hour.
After the merge-window dedupe, a shift starts at the first unassigned punch and includes every later
punch within SHIFT_WINDOW_HOURS (placeholder 14) of that first punch; shiftDate is the local date of
the first punch; a single punch keeps the missing-out path. NIGHT_SHIFT_CUTOFF_HOUR stays in config
but is unused.
Files: docker-compose.yml, erp-service/src/main/java/com/omvsab/erp/config/PayrollProperties.java, erp-service/src/main/java/com/omvsab/erp/service/TimesheetService.java, erp-service/src/main/resources/application.properties, erp-service/src/test/java/com/omvsab/erp/config/PayrollPropertiesStartupTest.java, erp-service/src/test/java/com/omvsab/erp/service/TimesheetServiceTest.java, erp-service/src/test/java/com/omvsab/erp/service/TimesheetShiftGroupingTest.java
Open risks:
- Written without compiling or running tests.
- Two shifts that start on the same local date (at least the window apart) share one
  (empCode, shiftDate) key; lookups by that key, such as audit decisions and the overtime map,
  match the first one.
- A punch within the window of a shift's first punch always joins that shift, including a
  new entry made soon after an exit.
- SHIFT_WINDOW_HOURS=14 is a placeholder pending the company policy.

## 2026-12-05 Backdated punch quarantine
START_HASH: a908f2ccabbd2e7ee3418b717ce2418b76b86678
- engine.py: backdated_punch detail carries punch_recv_ts and punch_dev_epoch.
- store.py: quarantine_backdated_punch sets corr_time to the arrival time.
- pipeline.py: applied after retroactive corrections.
- Why: the dataset replay showed 4 timesheet differences, all on the 3 injected backdated punches; the flag fired but the claimed time was still used for hours.
- Verification by the author: none run. Expected: compare_roster.py shows no differences.
- Open risk: a later retroactive correction that starts before this punch can overwrite it.

## 2026-12-05 Frontend salary profiles and payslip columns
- START_HASH: a908f2ccabbd2e7ee3418b717ce2418b76b86678
- T1: lib/types.ts and lib/schemas.ts: Employee gets salaryMode, basicMonthly, hraMonthly, specialAllowanceMonthly, pfApplicable, esicApplicable; Payslip gets salaryMode, paidDays, lopDays, basicEarned, hraEarned, specialEarned, overtimePay, employerPf, employerEsic (number, text or null). All optional and nullable so older responses still parse.
- T2: Employee master form has a Pay mode select (Hourly default, Monthly shows Basic, HRA, Special allowance, PF applicable, ESIC applicable and a computed monthly gross); validation runs before submit (identity fields required with the ERP length limits; monthly Basic required; amounts numbers of 0 or more). Directory table adds Mode, Basic, HRA, Special, Gross.
- T3: PayslipTable (new) with Paid days, LOP days, Basic, HRA, Special, Overtime pay, Employer PF, Employer ESIC, showing a dash when a value is missing or null; Export payslips CSV on the salary page through the roster CSV helper; salary notice gains "Salary profiles and statutory rules are pending company policy and accountant review."
- T4: roster rows named Unknown User get an "Unregistered PIN - not paid" pill and a Payroll note CSV column; First in and Last out are shown in the configured locale (zoneless ERP times as site wall-clock, zoned times converted to the configured time zone) while the CSV keeps raw values; pluralize helper for entries, devices, serials and flags; duplicated no user-management notice removed from the role manager; devIndicators set to false in next.config.mjs.
- CSV change: csvCell no longer prefixes plain numeric text such as -120.50 (formulas are still prefixed).
- No Aadhaar, PAN, UAN or ID-document field was added.
- Verification by the author: none run against the repo (no repo or Docker access). Syntax parse, the pure-function tests with a minimal vitest stand-in, type-check of the type and schema edits, server-render smoke tests and a dry run of this script on fixtures of the expected files; tsc on the project, vitest, the build and the browser were not run.
- Open risks: tests unexecuted and selectors may need fixes; the employee POST sends null monthly amounts and false statutory flags for hourly employees, which the backend DTO was not seen to confirm.

## 2026-12-05 - Justified absences (apply_absence.py)
START_HASH: bb834a0f9b479139412211fa5efc4d8b596cdfaf
TASK L: new Absence entity with GET/POST /api/absences (ADMIN only). In MONTHLY mode a working day
inside a paid absence range counts as a full present day for paidDays; punches that day win.
PAYROLL_ABSENCE_PAID_TYPES (placeholder VACATION,MEDICAL,OPERATIONAL_CLOSURE; PERSONAL unpaid)
decides which types are paid. A MONTHLY employee with a paid absence on a working day gets a
payable row even with no punches in the period.
Files: docker-compose.yml, erp-service/src/main/java/com/omvsab/erp/config/PayrollProperties.java, erp-service/src/main/java/com/omvsab/erp/config/SecurityConfig.java, erp-service/src/main/java/com/omvsab/erp/controller/AbsenceController.java, erp-service/src/main/java/com/omvsab/erp/dto/AbsenceDTO.java, erp-service/src/main/java/com/omvsab/erp/model/Absence.java, erp-service/src/main/java/com/omvsab/erp/model/enums/AbsenceType.java, erp-service/src/main/java/com/omvsab/erp/repository/AbsenceRepository.java, erp-service/src/main/java/com/omvsab/erp/service/MonthlySalaryCalculator.java, erp-service/src/main/java/com/omvsab/erp/service/PayrollService.java, erp-service/src/main/resources/application.properties, erp-service/src/test/java/com/omvsab/erp/PayrollFlowIntegrationTest.java, erp-service/src/test/java/com/omvsab/erp/config/PayrollPropertiesStartupTest.java, erp-service/src/test/java/com/omvsab/erp/controller/AbsenceControllerTest.java, erp-service/src/test/java/com/omvsab/erp/dto/AbsenceDtoValidationTest.java, erp-service/src/test/java/com/omvsab/erp/service/MonthlySalaryCalculatorAbsenceTest.java, erp-service/src/test/java/com/omvsab/erp/service/PayrollServiceAbsenceTest.java, erp-service/src/test/java/com/omvsab/erp/service/PayrollServiceMonthlyTest.java
Open risks:
- Written without compiling or running tests.
- The paid types are placeholders pending the company policy and the accountant.
- There is no endpoint to edit or delete an absence.
- Overlapping absences are accepted; each day counts once.
- Absences for HOURLY employees are stored but have no payroll effect.

## WP-ABSENCES-UI: admin Absences page
START_HASH: 5cba4f0f3f0f1cfbf8e58b96eaf329fc789cc206

Added the ADMIN-only /absences page for the /api/absences endpoints: form with client validation, register table with
employee filter, type labels, locale dates, and the server-side paid-types notice. Added "absences" to the proxy
allowlist, absence routes, types and zod schemas, the Absences navigation item and access-matrix row.
Updated the admin page counts in tests (8 -> 9); the supervisor count stays 4.

Not run when this entry was written: npx tsc --noEmit, npm test, npm run build, browser checks.

## 2026-12-09 - WP-DEVICE-USER-CMD: ERP-triggered terminal user / fingerprint enrollment commands
START_HASH: 5cba4f0f3f0f1cfbf8e58b96eaf329fc789cc206
Verification level: C (static review). Written without compiling or running anything.
Integrity: POST /cmd/enqueue-user/{sn} (pin digits only max 24, name max 24, mode USER or ENROLL_FP;
control characters, tab, CR, LF and '=' rejected with 422; serial outside AUTHORIZED_SERIALS gives 404),
GET /cmd/recent/{sn}?limit= (max 50, newest first). enqueue_device_cmd now returns the new row id.
ERP: POST /api/devices/{sn}/users {empCode, mode} and GET /api/devices/{sn}/commands (ADMIN only).
The name is taken from the employee record and cleaned; integrity failures become 502.
No schema change. No detection flag was changed. If a pushed user raises users_increased on the real
terminal, that flag is left as is and must be reported.
Files: erp-service/src/main/java/com/omvsab/erp/client/IntegrityClient.java, erp-service/src/main/java/com/omvsab/erp/client/IntegrityCommandException.java, erp-service/src/main/java/com/omvsab/erp/controller/DeviceCommandController.java, erp-service/src/main/java/com/omvsab/erp/dto/DeviceUserCommandDTO.java, erp-service/src/test/java/com/omvsab/erp/PayrollFlowIntegrationTest.java, erp-service/src/test/java/com/omvsab/erp/controller/DeviceCommandControllerTest.java, integrity-service/app/main.py, integrity-service/app/store.py, integrity-service/app/tests/test_device_commands.py
Commands to run (results not recorded yet, replace this line with the real summary lines):
- docker compose exec integrity python -m app.selftest
- docker compose exec integrity pytest
- cd erp-service && mvn test
Limitations:
- The command strings (DATA UPDATE USERINFO ..., ENROLL_FP ...) follow the ZK push protocol and were NOT
  tested on a real eSSL 990X-C terminal. They are UNVERIFIED.
- ERP rejects a non-numeric employee code with 400; mode validation (400) runs before the device and
  employee lookups (404).
- Any integrity failure, including its own 404 or 422, reaches the ERP caller as 502.
Manual terminal test: enqueue for a spare PIN (903), then run 'docker compose logs -f integrity' and look
for the 'C:<id>:...' response to the next getrequest poll and the devicecmd request with its Return= code.
Then call GET /api/devices/{sn}/commands to see the status (COMPLETED when Return=0, otherwise FAILED).
