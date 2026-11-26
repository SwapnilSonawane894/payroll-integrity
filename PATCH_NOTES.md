# Apply notes

Copy the files into the repo root, keeping paths. Then:

1. Append `frontend/env.example.additions` to `frontend/.env.example`, set the same variables in your real `.env` and in docker-compose (the app now requires SITE_ORIGIN, SESSION_IDLE_TIMEOUT_MS, SESSION_ABSOLUTE_TIMEOUT_MS, LOGIN_MAX_ATTEMPTS, LOGIN_WINDOW_MS, LOGIN_LOCKOUT_MS).
2. Merge `frontend/next.config.ts` with your existing one (keep any `allowedDevOrigins`). On Replit previews set FRAME_ANCESTORS for development only.
3. Merge `.gitignore` with the existing root file. Append `docs/ENGINEERING_LOG.append.md` to the log.
4. Delete `frontend/tailwind.config.ts` and uninstall `tailwindcss`, `@tailwindcss/postcss` and the postcss config if nothing else uses them.
5. In `frontend/src/components/ConsolePages.tsx` the old `AuditTrailPage` is now unused (the route imports the feature version); delete it in the WP3 split.
6. Merge `docs/compose-frontend-prod.snippet.yml` into docker-compose.yml.
7. Run: `npm ci && npx tsc --noEmit && npx eslint . && npx vitest run && npx next build` and paste the output back.

Deleted: frontend/tailwind.config.ts (owner step).
