/**
 * ==========================================================
 * Sports Day Manager
 *
 * File: ui-events.js
 *
 * Organiser Events tab rendering: event list, details, settings, run status and banners.
 * ==========================================================
 */

'use strict';

Object.assign(EventView, {
  /** Build escaped selector options for current and historical Sports Days. */
  renderSportsDayOptions(sportsDays) {
    return sportsDays
      .map(
        (sportsDay) =>
          `<option value="${this.escapeHtml(sportsDay.ID)}">${this.escapeHtml(sportsDay.Name)}${sportsDay.Active ? ' (current)' : ''}</option>`,
      )
      .join('');
  },

  /**
   * Renders the event browser table.
   *
   * @param {Object[]} events
   * @param {Object|null} currentEvent
   * @param {Object[]} pointProfiles
   */
  renderEventTable(events, currentEvent, pointProfiles = []) {
    const container = document.getElementById('events');

    if (!events.length) {
      container.innerHTML = `<p class="loading">No events available.</p>`;

      return;
    }

    let markup = `

<table>

<thead>

<tr>

<th>Name</th>

<th>Event Format</th>

<th>Points Profile</th>

<th>Status</th>

<th>Enabled</th>

</tr>

</thead>

<tbody>

`;

    events.forEach((event) => {
      const selectedClass =
        currentEvent && currentEvent.ID === event.ID ? 'selected-row' : '';
      const pointProfile = pointProfiles.find(
        (profile) => profile.ID === event.PointsProfileID,
      );

      markup += `

<tr class="${selectedClass}"
    data-event-identifier="${this.escapeHtml(event.ID)}" onclick="selectEvent(this.dataset.eventIdentifier)">

<td>${this.escapeHtml(event.Name)}</td>

<td>${this.escapeHtml(event.EventType)}</td>

<td>${this.escapeHtml(pointProfile?.Name || event.PointsProfileID)}</td>

<td>${this.escapeHtml(event.Status)}</td>

<td>${this.formatBoolean(event.Enabled)}</td>

</tr>

`;
    });

    markup += `

</tbody>

</table>

`;

    container.innerHTML = markup;
  },

  /**
   * Renders the selected event summary.
   *
   * @param {Object|null} event
   * @param {Object|null} pointsProfile
   * @param {Object[]} matches
   * @param {Object[]} teams
   * @param {boolean} requestPending
   * @param {string} message
   * @param {boolean} messageIsError
   * @param {Object|null} eventRun
   * @param {Object|null} race
   * @param {string} raceCategory
   * @param {Object|null} doubleTeamMatch
   * @param {Object|null} distance
   * @param {string} distanceCategory
   * @param {string} eventViewMode
   * @param {Object|null} eventHistory
   * @param {boolean} historyLoading
   * @param {string} historyError
   * @param {Object[]} availablePointProfiles
   * @param {boolean} distanceCorrectionEnabled
   */
  renderEventDetails(
    event,
    pointsProfile = null,
    matches = [],
    teams = [],
    requestPending = false,
    message = '',
    messageIsError = false,
    eventRun = null,
    race = null,
    raceCategory = 'Male',
    doubleTeamMatch = null,
    distance = null,
    distanceCategory = 'Male',
    eventViewMode = 'current',
    eventHistory = null,
    historyLoading = false,
    historyError = '',
    availablePointProfiles = [],
    distanceCorrectionEnabled = false,
  ) {
    const container = document.getElementById('event-details');

    if (!event) {
      container.innerHTML = '';

      return;
    }

    const eventEnabled = event.Enabled === true || event.Enabled === 'TRUE';
    const eventControlsDisabled = requestPending || !eventEnabled;

    container.innerHTML = `

<div class="card event-details-card">

<h3>${this.escapeHtml(event.Name)}</h3>

<p>
    <strong>Event Format:</strong>
    ${this.escapeHtml(event.EventType)}
</p>

<p>
    <strong>Points Profile:</strong>
    ${this.escapeHtml(pointsProfile?.Name || event.PointsProfileID)}
</p>

<p>
    <strong>Status:</strong>
    ${this.escapeHtml(event.Status)}
</p>

<p>
    <strong>Enabled:</strong>
    ${this.formatBoolean(event.Enabled)}
</p>

${this.renderEventViewTabs(eventViewMode)}

${
  eventViewMode === 'history'
    ? `
${this.renderEventHistory(eventHistory, historyLoading, historyError)}`
    : `
${this.renderEventConfiguration(event, availablePointProfiles, requestPending)}

${!eventEnabled ? '<p class="event-disabled-notice">This event is disabled. Its progress is preserved and unfinished-results warnings are hidden. Enable it in Event settings to resume.</p>' : ''}

${this.renderEventRun(eventRun, eventControlsDisabled, eventEnabled)}

${this.renderPointsProfile(pointsProfile)}

${this.renderEventMessage(message, messageIsError)}

${this.renderRoundRobin(event, matches, teams, eventControlsDisabled)}

${this.renderTournament(event, matches, teams, eventControlsDisabled)}

${this.renderRace(event, race, teams, raceCategory, eventControlsDisabled)}

${this.renderDoubleTeam(event, doubleTeamMatch, teams, eventControlsDisabled)}

${this.renderDistance(
  event,
  eventRun,
  distance,
  teams,
  distanceCategory,
  eventControlsDisabled,
  distanceCorrectionEnabled,
)}
`
}

</div>

`;
  },

  /** Render editable name, point profile and availability for one event. */
  renderEventConfiguration(event, pointProfiles, requestPending) {
    const enabled = event.Enabled === true || event.Enabled === 'TRUE';

    return `<details id="event-configuration" class="event-configuration">
<summary>Event settings</summary>
<div class="event-configuration-fields">
<label for="event-name">Name
<input id="event-name" type="text" maxlength="100" value="${this.escapeHtml(event.Name)}" ${requestPending ? 'disabled' : ''} />
</label>
<label for="event-format-display">Event format
<input id="event-format-display" type="text" value="${this.escapeHtml(event.EventType)}" disabled />
</label>
<label for="event-point-profile">Points profile
<select id="event-point-profile" ${requestPending ? 'disabled' : ''}>
${pointProfiles
  .map(
    (profile) =>
      `<option value="${this.escapeHtml(profile.ID)}" ${profile.ID === event.PointsProfileID ? 'selected' : ''}>${this.escapeHtml(profile.Name)}</option>`,
  )
  .join('')}
</select>
</label>
<label class="event-enabled-control" for="event-enabled">
<input id="event-enabled" type="checkbox" ${enabled ? 'checked' : ''} ${requestPending ? 'disabled' : ''} />
Enabled
</label>
<p id="event-configuration-message" role="status" aria-live="polite"></p>
<button type="button" onclick="saveEventConfiguration()" ${requestPending ? 'disabled' : ''}>Save event settings</button>
</div>
</details>`;
  },

  /** Build controls for switching between the current run and history. */
  renderEventViewTabs(eventViewMode) {
    return `
<div class="event-view-tabs" role="group" aria-label="Event view">
<button class="read-only-navigation ${eventViewMode === 'current' ? 'active' : ''}"
        onclick="showCurrentEventView()">
    Current Run
</button>
<button class="read-only-navigation ${eventViewMode === 'history' ? 'active' : ''}"
        onclick="openEventHistory()">
    History
</button>
</div>`;
  },

  /** List runs awaiting confirmation, with safe links to their event screens. */
  renderConfirmationBanner(statuses, error = '') {
    if (error) {
      return `<div class="confirmation-banner confirmation-banner-error" role="status">${this.escapeHtml(error)}</div>`;
    }
    const pending = (statuses || []).filter(
      (status) =>
        status.NeedsConfirmation &&
        status.Enabled !== false &&
        status.Enabled !== 'FALSE',
    );
    if (!pending.length) {
      return '';
    }
    return `<div class="confirmation-banner" role="status">
            <strong>Unconfirmed results — leaderboard totals may be out of date</strong>
            <p>Saved changes below are not included in the leaderboard. Previously confirmed scores remain in use until you confirm again.</p>
            <ul>${pending
              .map(
                (status) => `<li>
                <span><strong>${this.escapeHtml(status.EventName)}</strong> — ${status.CanConfirm ? 'ready to confirm' : 'finish the event, then confirm'}</span>
                <button type="button" data-event-id="${this.escapeHtml(status.EventID)}" onclick="openPendingEvent(this.dataset.eventId)">Review event</button>
            </li>`,
              )
              .join('')}</ul>
        </div>`;
  },

  /** Render run controls and emphasize confirmation when saved results changed. */
  renderEventRun(eventRun, requestPending, eventEnabled = true) {
    if (!eventRun) {
      return '';
    }
    const resultsConfirmed = eventRun.ResultsConfirmed === true;
    const canConfirm = eventEnabled && eventRun.Status === 'COMPLETE';
    const needsConfirmation =
      eventEnabled &&
      (eventRun.NeedsConfirmation ?? (canConfirm && !resultsConfirmed));
    const pendingMessage = !canConfirm
      ? 'Results have changed. Finish the event, then confirm them to update the leaderboard.'
      : resultsConfirmed
        ? 'Unconfirmed changes: the leaderboard still uses the previously confirmed results.'
        : 'These results are not included in the leaderboard yet. Confirm them below.';
    return `
<div class="event-run-summary">
    <div><strong>Current run:</strong> Run ${this.escapeHtml(eventRun.RunNumber)}
        <span class="event-run-status">${this.escapeHtml(eventRun.Status)}</span>
    </div>
    <button class="reset-event-button" onclick="resetCurrentEvent()" ${requestPending ? 'disabled' : ''}>Reset Event</button>
    ${needsConfirmation ? `<p id="confirmation-help" class="confirmation-help" role="status">${this.escapeHtml(pendingMessage)}</p>` : ''}
    ${
      canConfirm
        ? `<div class="result-confirmation">
        ${resultsConfirmed && !needsConfirmation ? `<span class="results-confirmed">Results confirmed (${this.escapeHtml(eventRun.ConfirmedResultCount || 0)} rows)</span>` : ''}
        <button id="btn-confirm-results" type="button"
            class="confirmation-button${needsConfirmation ? ' confirmation-button-pending' : ''}"
            ${needsConfirmation ? 'aria-describedby="confirmation-help"' : ''}
            onclick="confirmCurrentEventResults()" ${requestPending ? 'disabled' : ''}>
            ${resultsConfirmed ? 'Update Confirmed Results' : 'Confirm Results'}
        </button>
    </div>`
        : ''
    }
</div>`;
  },

  /**
   * Renders feedback for event operations.
   *
   * @param {string} message
   * @param {boolean} isError
   * @returns {string}
   */
  renderEventMessage(message, isError) {
    if (!message) {
      return '';
    }

    return `

<p class="event-message ${isError ? 'error' : 'success'}">
    ${this.escapeHtml(message)}
</p>

`;
  },

  /**
   * Renders a point profile for preparation.
   *
   * @param {Object|null} pointsProfile
   * @returns {string}
   */
  renderPointsProfile(pointsProfile) {
    if (!pointsProfile) {
      return `

<p>
    <strong>Point Profile:</strong>
    No point profile loaded.
</p>

`;
    }

    let markup = `

<h4>Point Profile</h4>

<p>
    <strong>${this.escapeHtml(pointsProfile.Name)}</strong>
    (${this.escapeHtml(pointsProfile.ID)})
</p>

<table>

<thead>

<tr>

<th>Position</th>

<th>Points</th>

</tr>

</thead>

<tbody>

`;

    [
      ['First', 1],
      ['Second', 2],
      ['Third', 3],
      ['Fourth', 4],
    ].forEach((item) => {
      markup += `

<tr>

<td>${this.escapeHtml(item[1])}</td>

<td>${this.escapeHtml(pointsProfile[item[0]])}</td>

</tr>

`;
    });

    markup += `

</tbody>

</table>

`;

    return markup;
  },
});
