# Roadmap

## v1.7 — Streamline (in progress, branch `v1.7-streamline`)

- [x] Record the completed v1.4 manual review (all checks passed 2026-12-02)
- [x] Remove the Apps Script backend and the service generator; the Supabase
      services are now the only source of business logic
- [x] Remove the completed Google Sheets migration tooling
- [x] Remove the staging launcher (its project became production)
- [x] Consolidate documentation
- [x] Split the large organiser frontend files
- [x] Organiser Settings: download a spreadsheet backup of the selected Sports Day
- [ ] Deploy `sports-day-api` (needed for the backup download) and release

## Next

- [ ] Local backup script: full database dump plus the spreadsheet export in one
      step (see [deployment](DEPLOYMENT.md#backups) for the manual commands)
- [ ] Retire the Google Apps Script deployment and the original Google Sheet
      (owner decision; the code is preserved at tag `v1.0.0`)
- [ ] Consider converting the services from Sheet-shaped records to plain
      database rows (large change; only if it becomes a maintenance burden)

## Ideas, not planned

- Offline mode
- Participant self-registration or result submission
- User-defined event types
- Multiple organiser accounts with different permissions

## Decided against

- A permanent participant directory that tracks people across years
  (proposed and rejected for v1.6)
