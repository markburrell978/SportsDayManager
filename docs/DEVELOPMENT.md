# Development

Everything here runs on your own computer against fictional data. Nothing in
this guide touches production.

## Prerequisites

- Node.js 22.13+ (`.nvmrc`), then `npm ci`
- Python 3
- Docker Desktop (or another Docker-compatible runtime) for local Supabase
- Supabase CLI and Deno are run through `npx`; no separate install is needed

If the terminal cannot find `docker`, add Docker Desktop's tools for the
session:

```bash
export PATH="/Applications/Docker.app/Contents/Resources/bin:$PATH"
```

## Everyday checks

```bash
npm run check
```

Runs Prettier, ESLint, the Python style check and the Node test suite
(`supabase/tests/*.mjs`). GitHub runs the same command on every pull request
(`.github/workflows/quality.yml`).

## Local Practice site

```bash
npx --yes supabase@2.117.0 start      # first time: also creates and seeds the database
python3 supabase/scripts/practice.py
```

Then open:

- Organiser app: http://127.0.0.1:8080
- Tournament view: http://127.0.0.1:8080/participants.html

The launcher serves `web/` on this computer only, replaces
`js/runtime-config.js` with local Supabase settings, starts both Edge Functions
and creates (or reuses) a fictional organiser account. Its email and password
are in the ignored `.env.practice.json` in the repository root. A yellow
Practice banner shows you are not on the live site.

Ctrl+C stops the website and functions; the database keeps running. To stop it:

```bash
npx --yes supabase@2.117.0 stop
```

Local Studio (database browser) is at http://127.0.0.1:54323 while Supabase is
running.

### Resetting local data

```bash
npx --yes supabase@2.117.0 db reset --local
```

This deletes all local Practice changes, re-applies every migration and loads
the fictional `supabase/seed.sql`. Restart the launcher afterwards so it
recreates the Practice account. To apply new migrations while keeping
Practice data, use `npx --yes supabase@2.117.0 migration up --local` instead.

## Integration tests

These need local Supabase running with the fictional seed. They refuse
non-local hosts and roll back or clean up their changes.

```bash
# Edge Function type checks
npx --yes deno@2.9.6 check --config supabase/functions/sports-day-api/deno.json \
  supabase/functions/sports-day-api/index.ts
npx --yes deno@2.9.6 check --config supabase/functions/sports-day-view/deno.json \
  supabase/functions/sports-day-view/index.ts

# Database and API tests
SPORTS_DAY_TEST_DATABASE_URL='postgresql://postgres:postgres@127.0.0.1:54322/postgres' \
  npx --yes deno@2.9.6 task --config supabase/functions/sports-day-api/deno.json test

# Schema, role and acceptance checks
for check in schema_smoke local_acceptance least_privilege_role; do
  docker exec -i supabase_db_SportsDayManager \
    psql -U postgres -d postgres -v ON_ERROR_STOP=1 < supabase/tests/$check.sql
done

# Real Edge runtime with temporary users
python3 supabase/tests/edge_smoke.py

# Real frontend client against the running Practice site
SPORTS_DAY_PRACTICE_TEST=1 node --test supabase/tests/frontend_test.mjs
```

## Database changes

Every schema change is a new, timestamped migration. Never edit a migration
that has already been applied to production.

```bash
npx --yes supabase@2.117.0 migration new descriptive_change
# edit supabase/migrations/<timestamp>_descriptive_change.sql
npx --yes supabase@2.117.0 migration up --local
```

Add or update tests, then follow [deployment](DEPLOYMENT.md) to release it.

## Secrets

- Only the public project URL and publishable key may appear in `web/`.
- Local-only credentials live in ignored `.env.*` files.
- Edge Function secrets live in Supabase project secrets.
- `backups/` and `exports/` hold private production data and are ignored by Git.
