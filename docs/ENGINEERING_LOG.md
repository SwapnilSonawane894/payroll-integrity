# Engineering log

## 2026-11-26 - Frontend consistency fixes (FIX 1-4)
- START_HASH: 0d94f8b4e08d860d494ae85f89453c7ccdb8380e
- FIX 1: frontend compose environment block passes SITE_ORIGIN, SESSION_IDLE_TIMEOUT_MS, SESSION_ABSOLUTE_TIMEOUT_MS, LOGIN_MAX_ATTEMPTS, LOGIN_WINDOW_MS, LOGIN_LOCKOUT_MS (added where missing: none); .env.example gets the same keys with placeholders (added: ['SITE_ORIGIN', 'SESSION_IDLE_TIMEOUT_MS', 'SESSION_ABSOLUTE_TIMEOUT_MS', 'LOGIN_MAX_ATTEMPTS', 'LOGIN_WINDOW_MS', 'LOGIN_LOCKOUT_MS']); stray comment removed. Env names read by code but not in the block: ['FRAME_ANCESTORS', 'NODE_ENV', 'REPLIT_DEV_DOMAIN'].
- FIX 2: removed the timestamp-based AuditTrailPage from components/ConsolePages.tsx; the route uses features/auditTrail/AuditTrailPage (highest id wins). Source-text test added.
- FIX 3: TimesheetGrid uses canResolveTimesheet (confirmed by grep: True); existing test kept.
- FIX 4: Salary catch blocks clear the success message (4 updated); AppShell navigation test (SUPERVISOR sees 4 pages, no admin pages) and Salary page tests (notice, error after success) added.
- Verification by the author of this change: none run (no repository or Docker access). Owner runs: npx tsc --noEmit, npm test, npm run build, then the manual browser pass.
- Open risks: the two new Salary tests and the AppShell test were never executed and may need small selector fixes; SITE_ORIGIN must match the browser address; throttle store is in memory.
