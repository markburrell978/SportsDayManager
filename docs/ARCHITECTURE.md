# Architecture

Sports Day Manager is used by one organiser to run an annual Sports Day, with a
public read-only view for participants and spectators. Reliability and the
field-tested behaviour of the original app take priority over redesign.

## System overview

```text
Browser
  ├─ index.html (organiser)  ── signs in with Supabase Auth
  │        ↓ bearer token
  │   sports-day-api Edge Function ── checks organiser allow-list and CORS origin
  │        ↓ one transaction per request
  │   Supabase PostgreSQL (RLS on every table, dedicated sports_day_api role)
  │
  └─ participants.html (public)
           ↓ GET only, no sign-in
      sports-day-view Edge Function ── read-only transaction, minimal fields
```

- **Frontend:** plain HTML/CSS/JavaScript in `web/`, no framework or build step.
  GitHub Pages publishes `web/` on every push to `main`.
- **Organiser API:** `supabase/functions/sports-day-api/`. Each request loads the
  selected Sports Day into memory, runs the business services, then writes all
  changes in one PostgreSQL transaction. Writes take an advisory lock.
- **Tournament view API:** `supabase/functions/sports-day-view/`. GET-only,
  database-enforced read-only transaction, returns only public fields. Public
  access and participant names are controlled by `SPORTS_DAY_VIEW_ACCESS` and
  `SPORTS_DAY_VIEW_NAMES`.
- **Database:** schema is defined only by ordered files in
  `supabase/migrations/`. Browsers have no direct table access.

## Request flow (organiser)

1. `web/js/api.js` adds the bearer token, selected `sportsDayId` and, if the
   organiser enabled it, `allowHistoricalEditing`.
2. `index.ts` → `http.js` validates the token, allow-list and origin.
3. `application.js` handles Sports Day actions directly, otherwise loads a
   `UnitOfWork` (`repository.js`) and calls `dispatch.js`.
4. Services in `services/` read and change Sheet-shaped records (`ID`,
   `EventRunID`, `PointsAwarded`, ...) held by the `UnitOfWork`.
5. `repository.js` maps those records to PostgreSQL columns and flushes the
   journal of inserts, updates and deletes in the same transaction.

The Sheet-shaped records are a legacy of the original Google Sheets backend.
They keep the 28 original API actions and response shapes unchanged.

## Business rules

### Sports Days

- Every event-data table is scoped to a named Sports Day. One is current
  (`Active`); the Tournament view follows it.
- Starting a new Sports Day copies teams, point profiles and event definitions
  and creates a clean first run for each event. Competitors, results and engine
  data are not copied.
- Earlier Sports Days are read-only unless the organiser enables temporary
  editing in Settings. That permission is per browser tab and clears on
  switching Sports Day or reloading.
- Deleting a Sports Day needs the exact name typed and is refused for the last
  remaining one.

### Events and runs

- An Event is permanent configuration; an Event Run is one execution of it.
- Exactly one run is current per Event (enforced at commit by a partial unique
  index and deferred triggers).
- Reset closes the current run and creates the next numbered run in one
  transaction. Writes against a stale run ID are rejected.
- Earlier runs, their engine rows and results are kept and shown read-only in
  Event History, newest first.
- Disabled events keep their progress and results but do not raise
  confirmation warnings until re-enabled.

### Results, confirmation and scoring

- Completing an event does not change the leaderboard. The organiser confirms
  results, which replaces only that current run's `Results`.
- `Results.Position` is the confirmed placing and `Results.PointsAwarded` is the
  official award. The leaderboard and history sum `PointsAwarded`.
- Points come from the event's point profile at confirmation: 1st–4th map to
  four signed integers; later places score zero.
- Changing a profile's values or an event's profile marks affected scored
  current runs for reconfirmation; scores stay unchanged until then. Renames,
  unchanged saves and enable/disable do not.
- Saved engine revisions versus confirmed revisions drive pending-result
  notices.
- Round Robin ties share the ceiling of the average points of the places they
  occupy.
- Heat & Final and Distance score Male and Female categories independently.
- Each Double Team member receives the full points for its side's placing.
- Confirmed race and distance awards snapshot their category and
  representative competitor name for the Tournament view.

### Event formats

| Format       | Storage                             | Notes                                                                                             |
| ------------ | ----------------------------------- | ------------------------------------------------------------------------------------------------- |
| Round Robin  | `matches`                           | Every active-team pairing; standings by wins                                                      |
| Tournament   | `matches`                           | Two semi-finals, then third-place match and final                                                 |
| Heat & Final | `event_competitors`, `race_results` | Heat winner per team and category, then a four-team final                                         |
| Distance     | `distance_results`                  | Places 1–4 per category; completed runs can be corrected without reset; optional named competitor |
| Double Team  | `double_team_matches`               | Two sides of two distinct teams; winner side 1 or 2                                               |

### Leaderboard

All active teams appear, including zero or negative totals. Inactive teams and
non-current runs are excluded. Ties share a competition rank; alphabetical order
is only a display tiebreak.

## Security

- The browser holds only the public project URL and publishable key
  (`web/js/runtime-config.js`).
- `SPORTS_DAY_ORGANISER_IDS` lists the Supabase Auth user IDs allowed to use the
  organiser API; `SPORTS_DAY_ALLOWED_ORIGINS` lists allowed website origins.
- The Edge Function connects as the least-privilege `sports_day_api` role via
  `SPORTS_DAY_DATABASE_URL` (fallback: `SUPABASE_DB_URL`).
- Untrusted text is escaped before insertion into HTML.

## File map

### Frontend (`web/`)

| File                                                                         | Purpose                                                                                             |
| ---------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `index.html`, `css/main.css`, `css/styles.css`                               | Organiser app page and styles                                                                       |
| `participants.html`, `css/participants.css`                                  | Public Tournament view page and styles                                                              |
| `js/runtime-config.js`                                                       | Public production Supabase settings (replaced by the Practice launcher locally)                     |
| `js/auth.js`                                                                 | Supabase Auth sign-in, token refresh and tab-scoped session                                         |
| `js/session.js`                                                              | Sign-in gate and Practice banner                                                                    |
| `js/api.js`                                                                  | Organiser API client (`ApplicationInterface`)                                                       |
| `js/ui.js`                                                                   | Shared rendering helpers (escaping, team labels); the only rendering file the Tournament view loads |
| `js/ui-events.js`, `js/ui-history.js`, `js/ui-event-formats.js`              | Organiser rendering: Events tab, Event History, and the five event formats                          |
| `js/app.js`                                                                  | Organiser state (`ApplicationState`), start-up, navigation and confirmation notices                 |
| `js/app-sports-days.js`                                                      | Sports Day selection, creation, deletion, activation and historical editing                         |
| `js/app-leaderboard.js`, `js/app-competitors.js`, `js/app-point-profiles.js` | Leaderboard, Competitors and point profile actions                                                  |
| `js/app-events.js`                                                           | Events tab: loading, selection, settings, history, drafts, reset and confirmation                   |
| `js/app-event-formats.js`                                                    | Actions for the five event formats                                                                  |
| `js/form.js`, `js/drafts.js`                                                 | Form helpers and in-memory drafts for unsaved entries                                               |
| `js/page-location.js`                                                        | Remember tab, Sports Day and event in the URL fragment                                              |
| `js/spreadsheet.js`, `js/app-backup.js`                                      | Settings → Download spreadsheet backup (.xlsx writer with no external library)                      |
| `js/participant-api.js`, `js/participant-app.js`, `js/participant-view.js`   | Tournament view client, controller and rendering                                                    |

### Backend (`supabase/functions/`)

| File                                                         | Purpose                                                                                    |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------ |
| `sports-day-api/index.ts`, `http.js`                         | Entry point, auth, CORS and HTTP envelope                                                  |
| `sports-day-api/application.js`                              | Action routing, transaction, historical-day guard                                          |
| `sports-day-api/dispatch.js`                                 | Maps the original 28 actions to services                                                   |
| `sports-day-api/services/*.js`                               | Business rules for each area (teams, events, runs, engines, results, leaderboard, history) |
| `sports-day-api/services.js`, `utilities.js`, `constants.js` | Service wiring, shared validation and constants                                            |
| `sports-day-api/repository.js`                               | Loads a Sports Day, maps records to SQL and flushes changes                                |
| `sports-day-api/page_data.js`                                | One-request loaders for each organiser tab                                                 |
| `sports-day-api/sports_days.js`                              | Create, delete, list and activate Sports Days                                              |
| `sports-day-api/confirmation.js`                             | Pending-confirmation status                                                                |
| `sports-day-api/backup.js`                                   | Every Sports Day's records for the spreadsheet backup                                      |
| `sports-day-api/configuration.js`                            | Database address and key selection                                                         |
| `sports-day-api/participant_data.js`, `participant_http.js`  | Tournament view data and HTTP boundary                                                     |
| `sports-day-view/index.ts`                                   | Tournament view entry point                                                                |

### Other

| Path                                                   | Purpose                                                                                                |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| `supabase/migrations/`                                 | Ordered schema migrations; never edit one already applied to production                                |
| `supabase/seed.sql`                                    | Fictional local data; never apply to production                                                        |
| `supabase/scripts/practice.py`                         | Local Practice launcher                                                                                |
| `supabase/scripts/confirmed_points_reconciliation.sql` | Read-only check that confirmed awards match expected scores                                            |
| `supabase/scripts/check_python_style.py`               | Python naming and docstring check                                                                      |
| `supabase/tests/*.mjs`                                 | Node unit and frontend tests (`npm test`); `web_scripts.mjs` lists the organiser scripts in load order |
| `supabase/tests/*.js`                                  | Deno database/API integration tests (need local Supabase)                                              |
| `supabase/tests/*.sql`, `edge_smoke.py`                | Schema, role and Edge runtime checks                                                                   |

## Frontend conventions

The organiser scripts are plain browser scripts loaded in order by
`web/index.html`; top-level functions are shared globals and are called from
inline `onclick` handlers in the rendered HTML. When adding an organiser script,
add it to `web/index.html` and `supabase/tests/web_scripts.mjs` in the same
position. ESLint learns the shared function names from `web/js/app*.js`
automatically.
