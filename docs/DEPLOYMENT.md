# Deployment

Production is one Supabase project (London region) plus GitHub Pages.

| Part                                               | How it is deployed                                                     |
| -------------------------------------------------- | ---------------------------------------------------------------------- |
| `web/`                                             | Automatically by `.github/workflows/pages.yml` on every push to `main` |
| Edge Functions `sports-day-api`, `sports-day-view` | Manually with the Supabase CLI                                         |
| Database schema                                    | Manually with `supabase db push` from `supabase/migrations/`           |

Because the frontend publishes on merge, **deploy database and function changes
before merging to `main`**. New migrations must be additive so the current
live frontend keeps working in between.

## Release checklist

1. All checks pass on the branch: `npm run check`, plus the integration tests in
   [development](DEVELOPMENT.md) for backend changes.
2. Bump the asset version (`?v=x.y.z`) in `web/index.html` and
   `web/participants.html`, and the expected version in
   `supabase/tests/frontend_test.mjs`, so browsers do not mix old and new files.
3. Update `docs/CHANGELOG.md`.
4. **Back up production** (below).
5. If there are migrations, check exactly what will run, then apply:

   ```bash
   npx --yes supabase@2.117.0 db push --linked --dry-run
   npx --yes supabase@2.117.0 db push --linked
   ```

   Never pass `--include-seed` and never run `db reset --linked`.

6. If function code changed, deploy the affected function(s):

   ```bash
   npx --yes supabase@2.117.0 functions deploy sports-day-api
   npx --yes supabase@2.117.0 functions deploy sports-day-view
   ```

7. Merge the pull request to `main`; GitHub Pages publishes `web/`.
8. Smoke-test the live site: sign in, open each tab, open the Tournament view,
   and check the leaderboard totals are unchanged.
9. Tag the release: `git tag vX.Y.Z && git push origin vX.Y.Z`.

## Backups

Before every release (and before each Sports Day), take a private dump of the
production database into the ignored `backups/` folder:

```bash
folder="backups/$(date +%Y%m%d)-before-vX.Y.Z"
mkdir -p "$folder"
npx --yes supabase@2.117.0 db dump --linked -f "$folder/schema.sql"
npx --yes supabase@2.117.0 db dump --linked --data-only -f "$folder/data.sql"
npx --yes supabase@2.117.0 db dump --linked --role-only -f "$folder/roles.sql"
shasum -a 256 "$folder"/*.sql > "$folder/SHA256SUMS"
```

Copy the folder somewhere off this computer as well. For a quick readable copy
without the command line, use **Settings → Download spreadsheet backup** in the
organiser app; it cannot be restored automatically, so it complements rather
than replaces a database dump. A backup is only trusted
once it has been restored into a disposable local database and checked, for
example with `supabase/scripts/confirmed_points_reconciliation.sql`.

## Rollback

- **Frontend:** revert the merge on `main` (or push the previous tag's `web/`);
  Pages republishes automatically.
- **Edge Functions:** check out the previous release tag and redeploy the
  functions from it.
- **Database:** migrations are additive, so the previous frontend and functions
  keep working. Restoring data from a backup overwrites newer records, so
  preserve current data first and restore only deliberately.

Release tags `v1.0.0`–`v1.6.0` mark each released version. The original Google
Apps Script backend is preserved at tag `v1.0.0` and branch
`v1.0_AppScripts_Legacy_Dont_Remove`.

## Production configuration

Edge Function secrets (set in the Supabase dashboard or with
`supabase secrets set`):

| Secret                       | Purpose                                                                   |
| ---------------------------- | ------------------------------------------------------------------------- |
| `SPORTS_DAY_ORGANISER_IDS`   | Comma-separated Supabase Auth user IDs allowed to use the organiser API   |
| `SPORTS_DAY_ALLOWED_ORIGINS` | Allowed website origins (the exact GitHub Pages origin)                   |
| `SPORTS_DAY_DATABASE_URL`    | Connection for the least-privilege `sports_day_api` role                  |
| `SPORTS_DAY_VIEW_ACCESS`     | `public` enables the Tournament view; anything else (default) disables it |
| `SPORTS_DAY_VIEW_NAMES`      | `true` shows participant names in the Tournament view                     |

The browser receives only the project URL and publishable key in
`web/js/runtime-config.js`. Never put a secret key, database password or
connection string in `web/` or in Git.
