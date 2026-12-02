# v1.4 — owner manual review (complete)

Recorded: 2026-10-06. The owner chose to continue with v1.5 before completing
all manual v1.4 checks, and approved merging v1.4 together with v1.5 on
2026-10-06 while the checks were deferred.

Completed: 2026-12-02. The owner re-ran every manual check below against
production release v1.6.0 and all passed. The v1.4 stability changes are now
manually accepted.

## Checks

Automated checks passed at release: 60 Node tests, 12 database/API integration
tests, 29 Python tests with one optional skip, formatting, lint, generated adapter
consistency, Deno type checking and a separate restricted-role trigger check.

| Manual check | Owner status | Expected result |
| --- | --- | --- |
| Invalid or failed event saves | Passed | Heat/final/distance/settings entries stay visible with nearby feedback |
| Unsaved navigation and sign-out | Passed | Cancel retains the view and entries; discard never saves |
| Browser reload warning | Passed | Cancel keeps entries; explicitly leaving loses in-memory drafts |
| Completed distance correction | Passed | Same run, completion and other category retained; reconfirmation required |
| Profile value or assignment changes | Passed | Confirmed scores/history stay fixed until each affected event is reconfirmed |
| Unchanged profile/name edits | Passed | No new scoring warning |
| Disabled/re-enabled affected event | Passed | Progress retained; warning hidden while disabled and restored on enable |
| Repeated saves and refresh failures | Passed | One write; acknowledged saves are distinguished from refresh failure |

See [the implementation report](V1_4_STABILITY_REPORT.md) for the test steps.
For any future issue, reproduce it with a failing regression test, then fix it.

## Recovery checkpoint

A private, verified filesystem checkpoint is stored at
`backups/v1.4-before-v1.5-20261006/changes.tar.gz` (baseline v1.3.1, `e422c8d`).
It is no longer needed now that v1.4 is accepted and released; the `v1.3.1` and
later Git tags preserve every released version.
