/**
 * ==========================================================
 * Sports Day Manager
 *
 * File: ui-event-formats.js
 *
 * Rendering for the five event formats.
 * ==========================================================
 */

'use strict';

Object.assign(EventView, {
  /**
   * Renders round robin controls.
   *
   * @param {Object} event
   * @param {Object[]} matches
   * @param {Object[]} teams
   * @returns {string}
   */
  renderRoundRobin(event, matches, teams, requestPending) {
    if (event.EventType !== 'ROUND_ROBIN') {
      return '';
    }

    let markup = `

<h4>Round Robin</h4>

<button onclick="generateRoundRobinFixtures()" ${requestPending ? 'disabled' : ''}>

Generate Fixtures

</button>

`;

    if (!matches.length) {
      markup += `

<p class="loading">
    No fixtures have been generated for this event.
</p>

`;

      return markup;
    }

    markup += this.renderMatchTable(
      matches,
      teams,
      requestPending,
      (match) => `Round ${match.Round}`,
    );

    markup += this.renderRoundRobinPlacings(matches, teams);

    return markup;
  },

  /** Show final round-robin rankings once every fixture has a winner. */
  renderRoundRobinPlacings(matches, teams) {
    if (
      !matches.length ||
      !matches.every((match) => this.isMatchComplete(match))
    ) {
      return '';
    }
    const participatingTeamIdentifiers = [
      ...new Set(matches.flatMap((match) => [match.Team1ID, match.Team2ID])),
    ];
    const standings = participatingTeamIdentifiers
      .map((teamIdentifier) => ({
        teamIdentifier,
        wins: matches.filter((match) => match.WinnerID === teamIdentifier)
          .length,
      }))
      .sort((firstStanding, secondStanding) => {
        const winsDifference = secondStanding.wins - firstStanding.wins;
        return (
          winsDifference ||
          this.getTeamName(teams, firstStanding.teamIdentifier).localeCompare(
            this.getTeamName(teams, secondStanding.teamIdentifier),
          )
        );
      });

    return `<div class="round-robin-placings">
<h5>Final placings</h5>
<ol>
${standings
  .map((standing, index) => {
    const position =
      index > 0 && standings[index - 1].wins === standing.wins
        ? standings.findIndex((item) => item.wins === standing.wins) + 1
        : index + 1;
    return `<li value="${position}">${this.renderTeamLabelByIdentifier(
      teams,
      standing.teamIdentifier,
    )} <span class="wins">${standing.wins} win${standing.wins === 1 ? '' : 's'}</span></li>`;
  })
  .join('')}
</ol>
</div>`;
  },

  /**
   * Renders tournament setup, matches and final placings.
   *
   * @param {Object} event
   * @param {Object[]} matches
   * @param {Object[]} teams
   * @param {boolean} requestPending
   * @returns {string}
   */
  renderTournament(event, matches, teams, requestPending) {
    if (event.EventType !== 'TOURNAMENT') {
      return '';
    }

    let markup = `<h4>Knockout Tournament</h4>`;

    if (!matches.length) {
      return markup + this.renderTournamentSetup(teams, requestPending);
    }

    const sections = [
      {
        heading: 'Semi-finals',
        round: 1,
        /** Provide the display label for this tournament round. */
        name: (match, index) => `Semi-final ${index + 1}`,
      },
      {
        heading: 'Third-place playoff',
        round: 2,
        /** Provide the display label for this tournament round. */
        name: () => 'Third-place playoff',
      },
      {
        heading: 'Final',
        round: 3,
        /** Provide the display label for this tournament round. */
        name: () => 'Final',
      },
    ];

    sections.forEach((section) => {
      const roundMatches = matches.filter(
        (match) => Number(match.Round) === section.round,
      );

      markup += `<h5>${section.heading}</h5>`;

      if (!roundMatches.length) {
        markup += `
<p class="loading">
    Waiting for both semi-final results.
</p>`;

        return;
      }

      markup += this.renderMatchTable(
        roundMatches,
        teams,
        requestPending,
        section.name,
      );
    });

    markup += this.renderTournamentPlacings(matches, teams);

    return markup;
  },

  /**
   * Renders the four-team semi-final pairing form.
   *
   * @param {Object[]} teams
   * @param {boolean} requestPending
   * @returns {string}
   */
  renderTournamentSetup(teams, requestPending) {
    if (teams.length !== 4) {
      return `
<p class="error">
    A tournament requires exactly four active teams. ${teams.length} are currently available.
</p>`;
    }

    const selectors = [
      ['tournament-semi-1-team-1', 'Semi-final 1 — Team 1', 0],
      ['tournament-semi-1-team-2', 'Semi-final 1 — Team 2', 1],
      ['tournament-semi-2-team-1', 'Semi-final 2 — Team 1', 2],
      ['tournament-semi-2-team-2', 'Semi-final 2 — Team 2', 3],
    ];

    const selectedTeamIdentifiers = selectors.map(
      (selector) => teams[selector[2]].ID,
    );

    let markup = `
<p>Choose the two initial semi-final pairings.</p>
<div class="tournament-pairings">`;

    selectors.forEach((selector) => {
      markup += `
<label for="${selector[0]}">
    ${selector[1]}
    <select id="${selector[0]}"
            onchange="updateTournamentPairingOptions()"
            ${requestPending ? 'disabled' : ''}>
        ${this.renderTeamOptions(teams, teams[selector[2]].ID, selectedTeamIdentifiers)}
    </select>
</label>`;
    });

    markup += `
</div>
<button onclick="generateTournamentFixtures()" ${requestPending ? 'disabled' : ''}>
    Create Tournament
</button>`;

    return markup;
  },

  /** Build escaped team choices while disabling already selected teams. */
  renderTeamOptions(
    teams,
    selectedTeamIdentifier,
    unavailableTeamIdentifiers = [],
  ) {
    return (
      `<option value="">Choose team</option>` +
      teams
        .map(
          (team) => `
<option value="${this.escapeHtml(team.ID)}"
        ${team.ID === selectedTeamIdentifier ? 'selected' : ''}
        ${team.ID !== selectedTeamIdentifier && unavailableTeamIdentifiers.includes(team.ID) ? 'disabled' : ''}>
    ${this.escapeHtml(team.Name)}
</option>`,
        )
        .join('')
    );
  },

  /**
   * Renders matches using the shared winner-saving control.
   *
   * @param {Object[]} matches
   * @param {Object[]} teams
   * @param {boolean} requestPending
   * @param {Function} getRoundName
   * @returns {string}
   */
  renderMatchTable(matches, teams, requestPending, getRoundName) {
    let markup = `
<div class="table-scroll">
<table>
<thead>
<tr>
<th>Round</th>
<th>Team 1</th>
<th>Team 2</th>
<th>Winner</th>
<th>Status</th>
<th>Result</th>
</tr>
</thead>
<tbody>`;

    matches.forEach((match, index) => {
      const complete = this.isMatchComplete(match);
      const playable = Boolean(match.Team1ID && match.Team2ID);

      markup += `
<tr>
<td>${this.escapeHtml(getRoundName(match, index))}</td>
<td>${this.renderTeamLabelByIdentifier(teams, match.Team1ID)}</td>
<td>${this.renderTeamLabelByIdentifier(teams, match.Team2ID)}</td>
<td>${complete ? this.renderTeamLabelByIdentifier(teams, match.WinnerID) : '—'}</td>
<td>${this.formatMatchStatus(match)}</td>
<td>
<select data-match-identifier="${this.escapeHtml(match.ID)}" onchange="saveMatchWinner(this.dataset.matchIdentifier, this.value)"
        ${requestPending || !playable ? 'disabled' : ''}>
<option value="">Select winner</option>
${this.renderWinnerOption(teams, match.Team1ID, match.WinnerID)}
${this.renderWinnerOption(teams, match.Team2ID, match.WinnerID)}
</select>
</td>
</tr>`;
    });

    markup += `
</tbody>
</table>
</div>`;

    return markup;
  },

  /** Display the four tournament placings once placement matches finish. */
  renderTournamentPlacings(matches, teams) {
    if (
      matches.length !== 4 ||
      !matches.every((match) => this.isMatchComplete(match))
    ) {
      return '';
    }

    const finalMatch = matches.find((match) => Number(match.Round) === 3);

    const thirdPlaceMatch = matches.find((match) => Number(match.Round) === 2);

    if (!finalMatch || !thirdPlaceMatch) {
      return '';
    }

    const finalLoser =
      finalMatch.WinnerID === finalMatch.Team1ID
        ? finalMatch.Team2ID
        : finalMatch.Team1ID;

    const thirdPlaceLoser =
      thirdPlaceMatch.WinnerID === thirdPlaceMatch.Team1ID
        ? thirdPlaceMatch.Team2ID
        : thirdPlaceMatch.Team1ID;

    return `
<div class="tournament-placings">
<h5>Final placings</h5>
<ol>
<li>${this.renderTeamLabelByIdentifier(teams, finalMatch.WinnerID)}</li>
<li>${this.renderTeamLabelByIdentifier(teams, finalLoser)}</li>
<li>${this.renderTeamLabelByIdentifier(teams, thirdPlaceMatch.WinnerID)}</li>
<li>${this.renderTeamLabelByIdentifier(teams, thirdPlaceLoser)}</li>
</ol>
</div>`;
  },

  /**
   * Renders a gender-category heats and final race.
   *
   * @param {Object} event
   * @param {Object|null} race
   * @param {Object[]} teams
   * @param {string} category
   * @param {boolean} requestPending
   * @returns {string}
   */
  renderRace(event, race, teams, category, requestPending) {
    if (event.EventType !== 'HEAT_FINAL') {
      return '';
    }

    if (!race) {
      return `
<h4>Heats &amp; Final</h4>
<p class="loading">Loading race data...</p>`;
    }

    const categoryResults = race.results.filter(
      (result) => result.CompetitionGender === category,
    );

    const complete = this.isRaceCategoryComplete(categoryResults);

    let markup = `
<div class="race-engine">
<h4>Heats &amp; Final</h4>
<div class="race-categories" role="group" aria-label="Race category">
${['Male', 'Female']
  .map(
    (item) => `
<button class="${item === category ? 'active' : ''}"
        onclick="selectRaceCategory('${item}')"
        ${requestPending ? 'disabled' : ''}>
    ${item}
</button>`,
  )
  .join('')}
</div>
<div class="race-start">
<button onclick="startRaceEvent()" ${requestPending ? 'disabled' : ''}>
    ${race.entrantsExplicit ? 'Add Current Active Competitors' : 'Start Event'}
</button>
<span>
    ${
      race.entrantsExplicit
        ? `${this.escapeHtml(race.entrantCount)} explicit entrants saved`
        : 'No explicit entrants saved; currently using all active competitors'
    }
</span>
</div>
<h5>${this.escapeHtml(category)} team heats</h5>`;

    teams.forEach((team, index) => {
      const eligibleCompetitors = race.eligibleCompetitors.filter(
        (competitor) =>
          competitor.TeamID === team.ID &&
          competitor.CompetitionGender === category,
      );

      const savedResult = categoryResults.find(
        (result) => result.TeamID === team.ID,
      );

      const selectIdentifier = `race-heat-winner-${index}`;

      markup += `
<div class="race-heat-card">
<h6>${this.renderTeamLabel(team)}</h6>`;

      if (!eligibleCompetitors.length) {
        markup += `
<p class="loading">
    No eligible ${this.escapeHtml(category)} competitors are available for this team.
</p>`;
      } else {
        markup += `
<div class="race-heat-control">
<select id="${selectIdentifier}"
        data-team-identifier="${this.escapeHtml(team.ID)}"
        ${requestPending || complete ? 'disabled' : ''}>
<option value="">Choose heat winner</option>
${eligibleCompetitors
  .map(
    (competitor) => `
<option value="${this.escapeHtml(competitor.ID)}"
        ${savedResult && savedResult.CompetitorID === competitor.ID ? 'selected' : ''}>
    ${this.escapeHtml(competitor.Name)}
</option>`,
  )
  .join('')}
</select>
</div>`;
      }

      if (savedResult) {
        markup += `
<p>
    <strong>Selected:</strong>
    ${this.escapeHtml(
      this.getCompetitorName(
        race.eligibleCompetitors,
        savedResult.CompetitorID,
      ),
    )}
</p>`;
      }

      markup += `</div>`;
    });

    if (!complete) {
      markup += `
<p id="race-heat-message" role="status" aria-live="polite"></p>
<button class="save-heat-winners" onclick="saveRaceHeatWinners()"
        ${requestPending ? 'disabled' : ''}>
    Save selected heat winners
</button>`;
    }

    markup += this.renderRaceFinal(
      categoryResults,
      race.eligibleCompetitors,
      teams,
      category,
      requestPending,
    );

    markup += `</div>`;

    return markup;
  },

  /** Choose the incomplete, editable or completed race-final view. */
  renderRaceFinal(results, competitors, teams, category, requestPending) {
    const hasAllFinalists =
      teams.length === 4 &&
      results.length === teams.length &&
      teams.every((team) =>
        results.some((result) => result.TeamID === team.ID),
      );

    if (!hasAllFinalists) {
      return `
<div class="race-final">
<h5>${this.escapeHtml(category)} final</h5>
<p class="loading">
    Select one heat winner for every active team to open the final.
</p>
</div>`;
    }

    const complete = this.isRaceCategoryComplete(results);

    if (complete) {
      const orderedResults = [...results].sort(
        (firstRecord, secondRecord) =>
          Number(firstRecord.FinalPosition) -
          Number(secondRecord.FinalPosition),
      );

      return `
<div class="race-final race-complete">
<h5>${this.escapeHtml(category)} final placings</h5>
<ol>
${orderedResults
  .map(
    (result) => `
<li>
    ${this.escapeHtml(this.getCompetitorName(competitors, result.CompetitorID))}
    — ${this.renderTeamLabelByIdentifier(teams, result.TeamID)}
</li>`,
  )
  .join('')}
</ol>
${this.renderRaceFinalPositionControls(
  results,
  competitors,
  teams,
  requestPending,
)}
</div>`;
    }

    return `
<div class="race-final">
<h5>${this.escapeHtml(category)} final</h5>
<p>Assign each finalist a unique finishing position.</p>
${this.renderRaceFinalPositionControls(
  results,
  competitors,
  teams,
  requestPending,
)}
</div>`;
  },

  /** Build a finishing-position control for each finalist. */
  renderRaceFinalPositionControls(results, competitors, teams, requestPending) {
    let markup = `<div class="race-finalists">`;

    results.forEach((result) => {
      markup += `
<label for="race-final-position-${this.escapeHtml(result.ID)}">
<span>
    ${this.escapeHtml(this.getCompetitorName(competitors, result.CompetitorID))}
    <small>${this.renderTeamLabelByIdentifier(teams, result.TeamID)}</small>
</span>
<select id="race-final-position-${this.escapeHtml(result.ID)}"
        ${requestPending ? 'disabled' : ''}>
<option value="">Choose position</option>
${[1, 2, 3, 4]
  .map(
    (position) => `
<option value="${position}"
        ${Number(result.FinalPosition) === position ? 'selected' : ''}>
    ${this.formatOrdinal(position)}
</option>`,
  )
  .join('')}
</select>
</label>`;
    });

    markup += `
</div>
<p id="race-final-message" class="race-final-message" role="status" aria-live="polite"></p>
<button onclick="saveRaceFinalPositions()" ${requestPending ? 'disabled' : ''}>
    Save Final Positions
</button>`;

    return markup;
  },

  /** Require four finalists with all distinct finishing positions. */
  isRaceCategoryComplete(results) {
    return (
      results.length === 4 &&
      new Set(results.map((result) => result.TeamID)).size === 4 &&
      new Set(results.map((result) => result.CompetitorID)).size === 4 &&
      results.every((result) =>
        [1, 2, 3, 4].includes(Number(result.FinalPosition)),
      ) &&
      new Set(results.map((result) => Number(result.FinalPosition))).size === 4
    );
  },

  /** Render pairing, winner selection or completed combined-side results. */
  renderDoubleTeam(event, match, teams, requestPending) {
    if (event.EventType !== 'DOUBLE_TEAM') {
      return '';
    }

    if (teams.length !== 4) {
      return `
<div class="double-team-engine">
<h4>Double Team</h4>
<p class="error">
    A double-team event requires exactly four active teams. ${teams.length} are currently available.
</p>
</div>`;
    }

    const complete =
      match && (match.Complete === true || match.Complete === 'TRUE');

    const side1TeamIdentifiers = match
      ? [match.Side1Team1ID, match.Side1Team2ID]
      : [teams[0].ID, teams[1].ID];

    const side2Teams = teams.filter(
      (team) => !side1TeamIdentifiers.includes(team.ID),
    );

    let markup = `
<div class="double-team-engine">
<h4>Double Team</h4>
<p>Choose the two teams that form Side 1. Side 2 is formed automatically.</p>
<div class="double-team-setup">
<div class="double-team-side">
<h5>Side 1</h5>
<label for="double-team-side-1-team-1">
    First team
    <select id="double-team-side-1-team-1"
            onchange="updateDoubleTeamPreview()"
            ${requestPending || complete ? 'disabled' : ''}>
        ${this.renderDoubleTeamOptions(teams, side1TeamIdentifiers[0], side1TeamIdentifiers[1])}
    </select>
</label>
<label for="double-team-side-1-team-2">
    Second team
    <select id="double-team-side-1-team-2"
            onchange="updateDoubleTeamPreview()"
            ${requestPending || complete ? 'disabled' : ''}>
        ${this.renderDoubleTeamOptions(teams, side1TeamIdentifiers[1], side1TeamIdentifiers[0])}
    </select>
</label>
</div>
<div class="double-team-side double-team-preview">
<h5>Side 2</h5>
<p id="double-team-side-2-preview">
    ${side2Teams.map((team) => this.renderTeamLabel(team)).join(' + ')}
</p>
</div>
</div>
<button onclick="saveDoubleTeamPairing()"
        ${requestPending || complete ? 'disabled' : ''}>
    ${match ? 'Update Pairing' : 'Save Pairing'}
</button>`;

    if (!match) {
      return (
        markup +
        `
<p class="loading">Save the pairing to open winner controls.</p>
</div>`
      );
    }

    const side1Name = this.getCombinedSideName(
      teams,
      match.Side1Team1ID,
      match.Side1Team2ID,
    );

    const side2Name = this.getCombinedSideName(
      teams,
      match.Side2Team1ID,
      match.Side2Team2ID,
    );

    markup += `
<div class="double-team-fixture ${complete ? 'double-team-complete' : ''}">
<h5>Saved fixture</h5>
<div class="double-team-versus">
<strong>${this.renderCombinedSide(teams, match.Side1Team1ID, match.Side1Team2ID)}</strong>
<span>versus</span>
<strong>${this.renderCombinedSide(teams, match.Side2Team1ID, match.Side2Team2ID)}</strong>
</div>
<p><strong>Status:</strong> ${complete ? 'Complete' : 'In progress'}</p>`;

    if (complete) {
      const winningSide =
        Number(match.WinnerSide) === 1
          ? [match.Side1Team1ID, match.Side1Team2ID]
          : [match.Side2Team1ID, match.Side2Team2ID];

      markup += `
<p class="double-team-winner">
    <strong>Winner:</strong> ${this.renderCombinedSide(teams, winningSide[0], winningSide[1])}
</p>`;
    }

    markup += `
<label for="double-team-winner">
    Winning combined side
    <select id="double-team-winner" ${requestPending ? 'disabled' : ''}>
        <option value="">Choose winner</option>
        <option value="1" ${Number(match.WinnerSide) === 1 ? 'selected' : ''}>
            Side 1 — ${this.escapeHtml(side1Name)}
        </option>
        <option value="2" ${Number(match.WinnerSide) === 2 ? 'selected' : ''}>
            Side 2 — ${this.escapeHtml(side2Name)}
        </option>
    </select>
</label>
<button onclick="saveDoubleTeamWinner()" ${requestPending ? 'disabled' : ''}>
    Save Winner
</button>
</div>
</div>`;

    return markup;
  },

  /** Build team choices excluding the teammate already selected. */
  renderDoubleTeamOptions(
    teams,
    selectedTeamIdentifier,
    unavailableTeamIdentifier,
  ) {
    return (
      `<option value="">Choose team</option>` +
      teams
        .map(
          (team) => `
<option value="${this.escapeHtml(team.ID)}"
        ${team.ID === selectedTeamIdentifier ? 'selected' : ''}
        ${team.ID === unavailableTeamIdentifier ? 'disabled' : ''}>
    ${this.escapeHtml(team.Name)}
</option>`,
        )
        .join('')
    );
  },

  /** Join the names of the two teams forming one side. */
  getCombinedSideName(teams, firstTeamIdentifier, secondTeamIdentifier) {
    return [
      this.getTeamName(teams, firstTeamIdentifier),
      this.getTeamName(teams, secondTeamIdentifier),
    ].join(' + ');
  },

  /** Render both coloured team labels forming a combined side. */
  renderCombinedSide(teams, firstTeamIdentifier, secondTeamIdentifier) {
    return [firstTeamIdentifier, secondTeamIdentifier]
      .map((teamIdentifier) =>
        this.renderTeamLabelByIdentifier(teams, teamIdentifier),
      )
      .join(' + ');
  },

  /** Render category placings and the explicit event completion action. */
  renderDistance(
    event,
    eventRun,
    distance,
    teams,
    category,
    requestPending,
    correctionEnabled = false,
  ) {
    if (event.EventType !== 'DISTANCE') {
      return '';
    }

    if (!distance || !eventRun) {
      return `
<div class="distance-engine">
<h4>Distance Competition</h4>
<p class="loading">Loading team placings...</p>
</div>`;
    }

    if (teams.length !== 4) {
      return `
<div class="distance-engine">
<h4>Distance Competition</h4>
<p class="error">
    A distance competition requires exactly four active teams. ${teams.length} are currently available.
</p>
</div>`;
    }

    const completed = eventRun.Status === 'COMPLETE';
    const placingsReadOnly = completed && !correctionEnabled;

    const categoryResults = distance.results.filter(
      (result) => result.CompetitionGender === category,
    );

    const categoryComplete = this.isDistanceCategoryComplete(
      teams,
      categoryResults,
    );

    const allCategoriesComplete = ['Male', 'Female'].every((item) =>
      this.isDistanceCategoryComplete(
        teams,
        distance.results.filter((result) => result.CompetitionGender === item),
      ),
    );

    let markup = `
<div class="distance-engine ${completed ? 'distance-complete' : ''}">
<h4>Distance Competition</h4>
<p>Record the observed team finishing order for each competition category. You can optionally name the competitor who represented each team. Choices come from Competitors in the matching team and competition category.</p>
<div class="distance-categories" role="group" aria-label="Distance category">
${['Male', 'Female']
  .map(
    (item) => `
<button class="${item === category ? 'active' : ''}"
        onclick="selectDistanceCategory('${item}')"
        ${requestPending ? 'disabled' : ''}>
    ${item}
</button>`,
  )
  .join('')}
</div>
<h5>${this.escapeHtml(category)} team placings</h5>
<div class="distance-positions">`;

    teams.forEach((team, index) => {
      const savedResult = categoryResults.find(
        (result) => result.TeamID === team.ID,
      );

      markup += `
<div class="distance-team-result">
<span>${this.renderTeamLabel(team)}</span>
<label for="distance-position-${index}">Placing
<select id="distance-position-${index}"
        ${requestPending || placingsReadOnly ? 'disabled' : ''}>
    <option value="">Choose position</option>
    ${[1, 2, 3, 4]
      .map(
        (position) => `
    <option value="${position}"
            ${savedResult && Number(savedResult.Position) === position ? 'selected' : ''}>
        ${this.formatOrdinal(position)}
    </option>`,
      )
      .join('')}
</select>
</label>
${distance.participantSelectionAvailable === false ? '' : this.renderDistanceParticipant(team, category, distance.competitors || [], savedResult?.CompetitorID || '', index, requestPending || placingsReadOnly)}
</div>`;
    });

    markup += `
</div>
<p id="distance-message" role="status" aria-live="polite"></p>
<button onclick="saveDistanceCategoryPositions()"
        ${requestPending || placingsReadOnly ? 'disabled' : ''}>
    Save ${this.escapeHtml(category)} Placings
</button>`;

    if (categoryComplete) {
      const orderedResults = [...categoryResults].sort(
        (firstRecord, secondRecord) =>
          Number(firstRecord.Position) - Number(secondRecord.Position),
      );

      markup += `
<div class="distance-standings">
<h5>${completed ? 'Final' : 'Saved'} ${this.escapeHtml(category)} standings</h5>
<ol>
${orderedResults
  .map(
    (result) => `
<li>${this.renderTeamLabelByIdentifier(teams, result.TeamID)}${result.CompetitorID ? ` — ${this.escapeHtml(distance.competitors?.find((competitor) => competitor.ID === result.CompetitorID)?.Name || 'Name unavailable')}` : ''}</li>`,
  )
  .join('')}
</ol>
</div>`;
    }

    if (completed) {
      markup += `
<p class="distance-complete-message">
    This distance event is complete. Corrections stay in this run and require reconfirmation; official scores stay unchanged until then.
</p>
<button type="button" onclick="beginDistanceCorrection()" ${requestPending || correctionEnabled ? 'disabled' : ''}>Correct placings</button>`;
    } else {
      markup += `
<button class="distance-complete-button"
        onclick="completeDistanceEventRun()"
        ${requestPending || !allCategoriesComplete ? 'disabled' : ''}>
    Mark Distance Event Complete
</button>`;

      if (!allCategoriesComplete) {
        markup += `
<p class="loading">
    Save complete Male and Female placings before completing the event.
</p>`;
      }
    }

    markup += `</div>`;

    return markup;
  },

  /** Offer matching active participants, preserving any saved selection for corrections. */
  renderDistanceParticipant(
    team,
    category,
    competitors,
    selectedIdentifier,
    index,
    disabled,
  ) {
    const choices = competitors
      .filter(
        (competitor) =>
          competitor.ID === selectedIdentifier ||
          (competitor.Active &&
            competitor.TeamID === team.ID &&
            competitor.CompetitionGender === category),
      )
      .sort((first, second) =>
        String(first.Name).localeCompare(String(second.Name)),
      );
    return `<label for="distance-participant-${index}">Participant (optional)
<select id="distance-participant-${index}" ${disabled ? 'disabled' : ''}>
<option value="">No participant recorded</option>
${choices.map((competitor) => `<option value="${this.escapeHtml(competitor.ID)}" ${competitor.ID === selectedIdentifier ? 'selected' : ''}>${this.escapeHtml(competitor.Name)}</option>`).join('')}
</select></label>`;
  },

  /** Require every team to have one distinct category placing. */
  isDistanceCategoryComplete(teams, results) {
    const teamIdentifiers = results.map((result) => result.TeamID);

    const positions = results.map((result) => Number(result.Position));

    return (
      results.length === 4 &&
      new Set(teamIdentifiers).size === 4 &&
      teams.every((team) => teamIdentifiers.includes(team.ID)) &&
      new Set(positions).size === 4 &&
      positions.every((position) => [1, 2, 3, 4].includes(position))
    );
  },

  /**
   * Renders a winner option.
   *
   * @param {Object[]} teams
   * @param {string} teamIdentifier
   * @param {string} winnerIdentifier
   * @returns {string}
   */
  renderWinnerOption(teams, teamIdentifier, winnerIdentifier) {
    const selected = teamIdentifier === winnerIdentifier ? 'selected' : '';

    return `

<option value="${this.escapeHtml(teamIdentifier)}" ${selected}>
    ${this.escapeHtml(this.getTeamName(teams, teamIdentifier))}
</option>

`;
  },

  /**
   * Formats match status.
   *
   * @param {Object} match
   * @returns {string}
   */
  formatMatchStatus(match) {
    if (this.isMatchComplete(match)) {
      return 'Complete';
    }

    return 'Pending';
  },

  /** Interpret match completion from native or legacy Sheet booleans. */
  isMatchComplete(match) {
    return match.Complete === true || match.Complete === 'TRUE';
  },
});
