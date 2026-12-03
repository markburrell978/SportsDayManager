# Sports Day Manager

A mobile-friendly web app for running an annual Sports Day: teams, competitors,
five event formats, result confirmation, a live team leaderboard, event history
and a public read-only Tournament view.

- Organiser app: https://markburrell978.github.io/SportsDayManager/
- Tournament view: https://markburrell978.github.io/SportsDayManager/participants.html

Current release: **v1.6.0** (2026-10-09). See the [changelog](docs/CHANGELOG.md)
and [roadmap](docs/ROADMAP.md).

## Features

- Named annual Sports Days; start a new year by copying teams, point profiles
  and events, and browse or (temporarily) correct earlier years
- Competitor management with coloured team labels
- Round Robin, Tournament, Heat & Final, Distance and Double Team events
- Resettable event runs with read-only history of earlier runs
- Explicit **Confirm Results**: the leaderboard changes only when results are
  confirmed, and pending changes are flagged until reconfirmed
- Reusable point profiles (signed integer points for 1st–4th)
- Unsaved-entry protection and draft recovery after failed saves
- Public Tournament view with participants, leaderboard and named
  Male/Female results, refreshing every 30 seconds

## Architecture

```text
web/ (plain HTML/CSS/JS) on GitHub Pages
        ↓  organiser sign-in (Supabase Auth)
Supabase Edge Functions: sports-day-api (organiser), sports-day-view (public, read-only)
        ↓
Supabase PostgreSQL with row-level security
```

See [architecture](docs/ARCHITECTURE.md) for business rules and the file map.

## Repository layout

```text
web/                    frontend, published by .github/workflows/pages.yml
supabase/functions/     Edge Functions (organiser API and Tournament view)
supabase/migrations/    ordered PostgreSQL schema migrations
supabase/scripts/       local Practice launcher and maintenance SQL
supabase/tests/         unit, frontend, database and API tests
supabase/seed.sql       fictional local data only
docs/                   architecture, API, data model, development, deployment
```

## Quick start

```bash
npm ci
npm run check     # formatting, lint, Python style and Node tests
```

To run the app locally against fictional data, see
[development](docs/DEVELOPMENT.md). To release, see
[deployment](docs/DEPLOYMENT.md).

## Documentation

| Document | Purpose |
| --- | --- |
| [ARCHITECTURE.md](docs/ARCHITECTURE.md) | How the app works, business rules, file map |
| [API.md](docs/API.md) | Organiser API actions and response shapes |
| [DATA_MODEL.md](docs/DATA_MODEL.md) | PostgreSQL tables and constraints |
| [DEVELOPMENT.md](docs/DEVELOPMENT.md) | Local Practice site, tests and migrations |
| [DEPLOYMENT.md](docs/DEPLOYMENT.md) | Release steps, backups, rollback, secrets |
| [CODING_STANDARDS.md](docs/CODING_STANDARDS.md) | Style rules enforced by `npm run check` |
| [ROADMAP.md](docs/ROADMAP.md) | Open items and ideas |
| [CHANGELOG.md](docs/CHANGELOG.md) | Release history |

Release reports, migration runbooks and plans from v1.0–v1.6 were removed in
v1.7; they remain in Git history (for example at tag `v1.6.0`).
