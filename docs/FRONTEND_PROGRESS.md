# Frontend progress

Total 43 | DONE 0 | PARTIAL 23 | TODO 19 | BLOCKED 1 | OUT-OF-SCOPE 0

Percent complete = DONE / (total - out-of-scope) = 0/43 = 0.0%

No row is DONE: nothing has been run with `npm ci`, `tsc`, eslint, vitest or `next build` yet. Rows move to DONE when the owner pastes real command output.

| ID | Layer | Item | Status | Evidence | Owner-verified |
|---|---|---|---|---|---|
| L0-1 | L0 Config | Env-driven SITE_ORIGIN, session timeouts, login throttle limits | PARTIAL | frontend/src/lib/config.ts. Written, not executed (no node_modules/network where authored); syntax parse only | No |
| L0-2 | L0 Config | frontend/.env.example updated | PARTIAL | frontend/env.example.additions (owner appends; original .env.example not visible) | No |
| L0-3 | L0 Config | Root .gitignore covers required patterns (WP0) | PARTIAL | .gitignore (owner merges with existing; nested .git and package-lock.json checks are owner steps) | No |
| L1-1 | L1 Platform/security | Login drops unknown roles; fails only if none remain | PARTIAL | app/login/actions.ts, lib/loginPolicy.ts; Node run of sanitizeRoles asserts passed; actions.test.ts not run | No |
| L1-2 | L1 Platform/security | Proxy POST Origin/Host check against SITE_ORIGIN | PARTIAL | lib/proxy.ts, lib/originPolicy.ts; Node run of isSameSiteOrigin asserts passed; proxy.test.ts not run | No |
| L1-3 | L1 Platform/security | Login throttle per username+IP, limits from env | PARTIAL | lib/loginThrottle.ts; Node run of throttle asserts passed. In-memory per instance | No |
| L1-4 | L1 Platform/security | Security headers (CSP, frame-ancestors, nosniff, Referrer-Policy) | PARTIAL | frontend/next.config.ts; not built. Merge with existing next.config.ts | No |
| L1-5 | L1 Platform/security | Session idle and absolute timeout from env | PARTIAL | lib/session.ts, lib/sessionPolicy.ts, api/session/touch, components/SessionActivity.tsx; Node run of isSessionLive asserts passed | No |
| L1-6 | L1 Platform/security | /api/health without auth or secrets | PARTIAL | app/api/health/route.ts; not run | No |
| L2-1 | L2 API contract | lib/api/{routes,errors,schemas} | TODO | - | No |
| L2-2 | L2 API contract | zod schemas validated at the boundary | TODO | - | No |
| L2-3 | L2 API contract | Recorded JSON fixtures and contract tests | TODO | Needs Java DTOs | No |
| L2-4 | L2 API contract | PROPOSED: springdoc OpenAPI (separate commit) | TODO | - | No |
| L3-1 | L3 Data access | useErpMutation with invalidation | TODO | - | No |
| L3-2 | L3 Data access | Central query keys | TODO | - | No |
| L3-3 | L3 Data access | Pause polling when tab hidden | TODO | - | No |
| L4-1 | L4 Features | Roster: resolve only for PENDING_SUPERVISOR_APPROVAL | PARTIAL | app/(payroll)/_components/TimesheetGrid.tsx, features/roster/timesheetRules.ts; Node assert passed; component test not run | No |
| L4-2 | L4 Features | Audit trail: latest governs by highest id | PARTIAL | features/auditTrail/*; Node assert passed; component test not run | No |
| L4-3 | L4 Features | Login page shows ERP starting state and retries | PARTIAL | app/login/page.tsx; page.test.tsx not run | No |
| L4-4 | L4 Features | Roster month picker, grid, filters, CSV | TODO | - | No |
| L4-5 | L4 Features | Salary: confirm, ledger view, printable payslip, CSV | TODO | - | No |
| L4-6 | L4 Features | Employees: search, edit, validation | TODO | Needs Java limits | No |
| L4-7 | L4 Features | Devices: name/location edit | TODO | - | No |
| L4-8 | L4 Features | Devices: live status | BLOCKED | Needs PROPOSED GET /api/devices/{sn}/status | No |
| L4-9 | L4 Features | Audit trail filters and export | TODO | - | No |
| L4-10 | L4 Features | Fraud review drawer and pending timesheets | TODO | - | No |
| L4-11 | L4 Features | Dashboard device filter, refresh indicator | TODO | - | No |
| L5-1 | L5 UI kit | UserTable phone card layout | PARTIAL | components/ui/UserTable.tsx, app/globals.css (.table-stack); not viewed in a browser | No |
| L5-2 | L5 UI kit | DataTable, FormField, ConfirmDialog, Toast, Badge, MonthPicker, Tabs, Skeleton | TODO | - | No |
| L6-1 | L6 Routes/shell | error.tsx, loading.tsx, not-found.tsx | PARTIAL | app/error.tsx, app/loading.tsx, app/not-found.tsx; not built | No |
| L6-2 | L6 Routes/shell | NotPermittedPage wired | PARTIAL | app/not-permitted/page.tsx, lib/auth.ts redirect; not run | No |
| L6-3 | L6 Routes/shell | Responsive shell (sticky sidebar, mobile menu clearance, breakpoints) | PARTIAL | app/globals.css, components/AppShell.tsx, app/layout.tsx; not viewed in a browser | No |
| L6-4 | L6 Routes/shell | features/ split of ConsolePages.tsx (8 features) | PARTIAL | Only auditTrail moved; other 7 still in components/ConsolePages.tsx | No |
| L7-1 | L7 Cross-cutting | Colours only via CSS variables (chart and CSS) | PARTIAL | AnomalyChart.tsx, globals.css; globals.test.ts and AnomalyChart.test.tsx not run | No |
| L7-2 | L7 Cross-cutting | Tailwind removed | PARTIAL | @import removed from globals.css; owner deletes tailwind.config.ts and the dependency (package.json not visible) | No |
| L8-1 | L8 Quality | Regression tests for WP1 defects (1)-(7) | PARTIAL | 15 test files written; none run (6 of them have their pure logic asserted in Node, see log) | No |
| L8-2 | L8 Quality | Coverage thresholds in vitest.config.ts | TODO | - | No |
| L8-3 | L8 Quality | Component test per page | TODO | Needs Java DTOs | No |
| L8-4 | L8 Quality | Playwright e2e and axe (owner-run) | TODO | - | No |
| L8-5 | L8 Quality | CI workflow | PARTIAL | .github/workflows/frontend.yml; not run | No |
| L9-1 | L9 Delivery | Production Dockerfile | PARTIAL | frontend/Dockerfile; not built (needs Docker) | No |
| L9-2 | L9 Delivery | Compose frontend-prod profile; dev uses npm ci | PARTIAL | docs/compose-frontend-prod.snippet.yml; root compose not visible | No |
| L9-3 | L9 Delivery | FRONTEND_ARCHITECTURE.md, README section, DEMO_SCRIPT.md | TODO | - | No |
