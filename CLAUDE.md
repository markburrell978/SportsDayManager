# Sports Day Manager — notes for AI assistants

Read `README.md` and `docs/ARCHITECTURE.md` first. The app is live and used by
one organiser for a real annual event, so preserving existing behaviour and data
matters more than redesign.

## Rules

- Do not deploy, run `supabase db push`, deploy functions, change production
  secrets or edit production data unless the owner explicitly asks.
- Do not commit, push or merge unless asked. Work on a branch, never on `main`
  (merging to `main` publishes the website).
- Never commit secrets, `.env.*` files, `backups/`, `exports/` or real
  participant data. Only the public URL and publishable key may appear in `web/`.
- Every schema change is a new ordered migration in `supabase/migrations/`;
  never edit one already applied to production. Keep migrations additive.
- Never apply `supabase/seed.sql` or a reset to production. Do not reset the
  owner's local Practice database just to run tests.
- Use transactions for multi-row workflows (handled per request by
  `application.js`).
- Keep the frontend framework-free in `web/`.
- Keep `npm run check` passing and follow `docs/CODING_STANDARDS.md` (full-word
  names, purpose comment on every named function).
- Fix bugs test-first: reproduce with a failing test, then fix.

## Useful facts

- Production Supabase project: `jnzyedbrkxxaqxgsaavc` (London, `eu-west-2`).
  There is no separate hosted staging project; use the local Practice site
  (`docs/DEVELOPMENT.md`).
- The services use Sheet-shaped records (`ID`, `EventRunID`, `PointsAwarded`)
  mapped to SQL by `repository.js`; API response shapes must stay compatible.
- Official scores are `Results.PointsAwarded`, saved at confirmation.
- Asset URLs carry a release version (`?v=1.6.0`) that a test checks; bump it in
  both HTML pages and `supabase/tests/frontend_test.mjs` when releasing.
- Release steps and backups: `docs/DEPLOYMENT.md`.
