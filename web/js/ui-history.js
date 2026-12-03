/**
 * ==========================================================
 * Sports Day Manager
 *
 * File: ui-history.js
 *
 * Read-only Event History rendering.
 * ==========================================================
 */

'use strict';

Object.assign(EventView, {
  /** Render history loading, failure, empty and populated states. */
  renderEventHistory(history, loading, error) {
    if (loading) {
      return `
<div class="event-history">
<p class="loading">Loading event history...</p>
</div>`;
    }

    if (error) {
      return `
<div class="event-history">
<p class="error">
    Event history could not be loaded: ${this.escapeHtml(error)}
</p>
<button onclick="openEventHistory()">Try Again</button>
</div>`;
    }

    if (!history) {
      return `
<div class="event-history">
<p class="loading">Open History to load event runs.</p>
</div>`;
    }

    let markup = `
<div class="event-history">
<div class="event-history-toolbar">
<p>Read-only event runs, newest first.</p>
<button onclick="openEventHistory()">Refresh History</button>
</div>`;

    (history.Warnings || []).forEach((warning) => {
      markup += `
<p class="history-warning">
    ${this.escapeHtml(warning)}
</p>`;
    });

    if (!history.Runs || !history.Runs.length) {
      return (
        markup +
        `
<p class="loading">No event runs are available.</p>
</div>`
      );
    }

    history.Runs.forEach((run) => {
      markup += this.renderHistoryRun(run);
    });

    return markup + `</div>`;
  },

  /** Build one expandable run summary with outcomes and confirmed placings. */
  renderHistoryRun(run) {
    const resultLabel =
      run.ResultStatus === 'CONFIRMED'
        ? `Results confirmed (${run.ConfirmedResultCount})`
        : 'Results not confirmed';

    let markup = `
<details class="history-run-card ${run.IsCurrent ? 'history-current-run' : ''}"
         ${run.IsCurrent ? 'open' : ''}>
<summary>
    <strong>Run ${this.escapeHtml(run.RunNumber)}</strong>
    <span>${this.escapeHtml(this.formatHistoryStatus(run.Status))}</span>
    <span>${run.IsCurrent ? 'Current' : 'Previous'}</span>
    <span>${this.escapeHtml(resultLabel)}</span>
</summary>
<div class="history-run-body">`;

    if (run.StartedAt || run.CompletedAt) {
      markup += `
<p class="history-timestamps">
    ${
      run.StartedAt
        ? `Started: ${this.escapeHtml(this.formatHistoryDate(run.StartedAt))}`
        : ''
    }
    ${run.StartedAt && run.CompletedAt ? ' · ' : ''}
    ${
      run.CompletedAt
        ? `Completed: ${this.escapeHtml(this.formatHistoryDate(run.CompletedAt))}`
        : ''
    }
</p>`;
    }

    (run.Warnings || []).forEach((warning) => {
      markup += `
<p class="history-warning">
    ${this.escapeHtml(warning)}
</p>`;
    });

    markup += this.renderHistoryOutcomes(run.Outcomes);

    if (!run.Outcomes || !run.Outcomes.ResultsCategorised) {
      markup += this.renderHistoryResults(run.Results);
    }

    if (run.ResultStatus !== 'CONFIRMED' && run.Status === 'COMPLETE') {
      markup += `
<p class="loading">
    This run was completed, but its results were not confirmed.
</p>`;
    }

    return (
      markup +
      `
</div>
</details>`
    );
  },

  /** Choose the read-only outcome renderer for the event format. */
  renderHistoryOutcomes(outcomes) {
    if (!outcomes || !outcomes.HasData) {
      return `
<section class="history-outcomes">
<h4>Recorded outcome</h4>
<p class="loading">No event data was recorded for this run.</p>
</section>`;
    }

    if (outcomes.Type === 'ROUND_ROBIN' || outcomes.Type === 'TOURNAMENT') {
      return this.renderHistoryMatches(outcomes);
    }

    if (outcomes.Type === 'HEAT_FINAL') {
      return this.renderHistoryRace(outcomes);
    }

    if (outcomes.Type === 'DISTANCE') {
      return this.renderHistoryDistance(outcomes);
    }

    if (outcomes.Type === 'DOUBLE_TEAM') {
      return this.renderHistoryDoubleTeam(outcomes);
    }

    return `
<section class="history-outcomes">
<h4>Recorded outcome</h4>
<p class="loading">This event type has no history summary.</p>
</section>`;
  },

  /** Build the historical fixture table, including missing team references. */
  renderHistoryMatches(outcomes) {
    let markup = `
<section class="history-outcomes">
<h4>Recorded matches</h4>`;

    if (outcomes.ParticipatingTeams.length) {
      markup += `
<p>
    <strong>Teams:</strong>
    ${outcomes.ParticipatingTeams.map((team) =>
      this.renderHistoryTeam(team),
    ).join(', ')}
</p>`;
    }

    markup += `
<div class="table-scroll">
<table>
<thead>
<tr>
<th>Match</th>
<th>Team 1</th>
<th>Team 2</th>
<th>Winner</th>
<th>Status</th>
</tr>
</thead>
<tbody>`;

    outcomes.Matches.forEach((match) => {
      markup += `
<tr>
<td>${this.escapeHtml(match.Label)}</td>
<td>${this.renderHistoryTeam(match.Team1)}</td>
<td>${this.renderHistoryTeam(match.Team2)}</td>
<td>${match.Winner ? this.renderHistoryTeam(match.Winner) : '—'}</td>
<td>${this.escapeHtml(this.formatHistoryStatus(match.Status))}</td>
</tr>`;
    });

    return (
      markup +
      `
</tbody>
</table>
</div>
</section>`
    );
  },

  /** Build historical finalists and category finishing positions. */
  renderHistoryRace(outcomes) {
    let markup = `
<section class="history-outcomes">
<h4>Recorded heats and finals</h4>`;

    outcomes.Categories.forEach((category) => {
      markup += `
<div class="history-category">
<h5>${this.escapeHtml(category.Name)}</h5>`;

      if (!category.Entries.length) {
        markup += `
<p class="loading">No finalists were recorded.</p>`;
      } else {
        markup += `
<div class="table-scroll">
<table>
<thead>
<tr><th>Team</th><th>Competitor</th><th>Final position</th></tr>
</thead>
<tbody>`;

        category.Entries.forEach((entry) => {
          markup += `
<tr>
<td>${this.renderHistoryTeam(entry.Team)}</td>
<td>
    ${
      entry.CompetitorName
        ? this.escapeHtml(entry.CompetitorName)
        : `<span class="history-unavailable">Unavailable (${this.escapeHtml(entry.CompetitorID)})</span>`
    }
</td>
<td>${entry.FinalPosition === null ? 'Not recorded' : this.escapeHtml(this.formatOrdinal(entry.FinalPosition))}</td>
</tr>`;
        });

        markup += `</tbody></table></div>`;
      }

      if (outcomes.ResultsCategorised) {
        markup += this.renderHistoryResults(
          category.Results,
          'Confirmed placings',
        );
      }

      markup += `</div>`;
    });

    return markup + `</section>`;
  },

  /** Build the historical distance standings for each category. */
  renderHistoryDistance(outcomes) {
    let markup = `
<section class="history-outcomes">
<h4>Recorded distance placings</h4>`;

    outcomes.Categories.forEach((category) => {
      markup += `
<div class="history-category">
<h5>${this.escapeHtml(category.Name)}</h5>`;

      if (!category.Entries.length) {
        markup += `<p class="loading">No team placings were recorded.</p>`;
      } else {
        markup += `<ol class="history-placings">`;

        category.Entries.forEach((entry) => {
          markup += `
<li value="${this.escapeHtml(entry.Position || '')}">
    ${this.renderHistoryTeam(entry.Team)}
    ${entry.CompetitorName ? ` — ${this.escapeHtml(entry.CompetitorName)}` : ''}
    ${entry.Position === null ? '— position unavailable' : ''}
</li>`;
        });

        markup += `</ol>`;
      }

      if (outcomes.ResultsCategorised) {
        markup += this.renderHistoryResults(
          category.Results,
          'Confirmed placings',
        );
      }

      markup += `</div>`;
    });

    return markup + `</section>`;
  },

  /** Build historical paired sides and their recorded winner. */
  renderHistoryDoubleTeam(outcomes) {
    let markup = `
<section class="history-outcomes">
<h4>Recorded double-team fixture</h4>`;

    outcomes.Fixtures.forEach((fixture, index) => {
      const side1 = fixture.Side1.map((team) =>
        this.renderHistoryTeam(team),
      ).join(' + ');

      const side2 = fixture.Side2.map((team) =>
        this.renderHistoryTeam(team),
      ).join(' + ');

      markup += `
<div class="history-double-team">
${outcomes.Fixtures.length > 1 ? `<h5>Fixture ${index + 1}</h5>` : ''}
<p><strong>Side 1:</strong> ${side1}</p>
<p><strong>Side 2:</strong> ${side2}</p>
<p>
    <strong>Winner:</strong>
    ${
      fixture.WinnerSide === 1
        ? `Side 1 — ${side1}`
        : fixture.WinnerSide === 2
          ? `Side 2 — ${side2}`
          : 'Not recorded'
    }
</p>
<p><strong>Status:</strong> ${this.escapeHtml(this.formatHistoryStatus(fixture.Status))}</p>
</div>`;
    });

    return markup + `</section>`;
  },

  /** Build the official placing and points table for a historical run. */
  renderHistoryResults(results, heading = 'Confirmed results') {
    if (!results || !results.length) {
      return `
<section class="history-results">
<h4>${this.escapeHtml(heading)}</h4>
<p class="loading">Results have not been confirmed.</p>
</section>`;
    }

    let markup = `
<section class="history-results">
<h4>${this.escapeHtml(heading)}</h4>
<div class="table-scroll">
<table>
<thead>
<tr><th>Position</th><th>Team</th><th>Points</th></tr>
</thead>
<tbody>`;

    results.forEach((result) => {
      markup += `
<tr>
<td>${result.Position === null ? 'Unavailable' : this.escapeHtml(result.Position)}</td>
<td>${this.renderHistoryTeam(result)}</td>
<td>${result.Points === null ? 'Unavailable' : this.escapeHtml(result.Points)}</td>
</tr>`;
    });

    return (
      markup +
      `
</tbody>
</table>
</div>
</section>`
    );
  },

  /** Render a safely coloured team label or a missing-reference message. */
  renderHistoryTeam(team) {
    if (!team || !team.TeamName) {
      return `<span class="history-unavailable">
                Unavailable${team && team.TeamID ? ` (${this.escapeHtml(team.TeamID)})` : ''}
            </span>`;
    }

    return this.renderTeamLabel(team);
  },

  /** Convert stored status values into readable history labels. */
  formatHistoryStatus(status) {
    return String(status || 'Unknown')
      .toLowerCase()
      .replaceAll('_', ' ')
      .replace(/^./, (character) => character.toUpperCase());
  },

  /** Format valid timestamps and retain a readable fallback for legacy values. */
  formatHistoryDate(value) {
    const date = new Date(value);

    return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString();
  },
});
