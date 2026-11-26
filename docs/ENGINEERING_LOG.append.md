
<!-- Append below the last entry of docs/ENGINEERING_LOG.md and renumber to continue its sequence. -->
## Frontend WP0-WP2 slice, responsive and theme pass

- Date: 2026-11-25
- Change: hygiene files, WP1 defects (1)-(8), WP2 platform items, responsive/theme CSS, first feature split (audit trail), CI workflow, Dockerfile.
- Files: see PATCH_NOTES.md in the delivery zip.
- Commands run where authored (no repo, no node_modules, no network): `tsc` syntax-only parse of 44 files (0 syntax errors); Node run of compiled pure modules (loginPolicy, loginThrottle, originPolicy, sessionPolicy, timesheetRules, latestDecisions) with assertions mirroring the vitest tests: "ALL PURE-LOGIC ASSERTIONS PASSED".
- Not run: `npm ci`, full `tsc --noEmit`, eslint, vitest, `next build`, any browser or Docker step.
- Limitations: login throttle is in memory per server instance; X-Forwarded-For is only trustworthy behind your own proxy; WP3 (7 of 8 features), WP4, WP5, WP6, most of WP7 and WP8 docs remain TODO.
- Tracker: 0.0% DONE (see docs/FRONTEND_PROGRESS.md).
