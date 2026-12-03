/**
 * ==========================================================
 * Sports Day Manager
 *
 * File: app-event-formats.js
 *
 * Actions for the five event formats: distance, double team, heat and final, round robin and tournament.
 * ==========================================================
 */

'use strict';

/** Switch the visible distance category and clear previous feedback. */
function selectDistanceCategory(category) {
  if (
    category === ApplicationState.distanceCategory ||
    !['Male', 'Female'].includes(category) ||
    !allowEventNavigation()
  ) {
    return;
  }

  ApplicationState.distanceCategory = category;

  clearEventMessage();

  renderEvents();
}

/** Validate and save the selected category's team placings without losing drafts. */
async function saveDistanceCategoryPositions() {
  if (
    !ApplicationState.currentEvent ||
    !ApplicationState.currentEventRun ||
    !ApplicationState.currentDistance ||
    ApplicationState.eventRequestPending
  ) {
    return;
  }
  const positions = ApplicationState.teams.map((team, index) => ({
    teamId: team.ID,
    position: Number(
      document.getElementById(`distance-position-${index}`).value,
    ),
    ...(document.getElementById(`distance-participant-${index}`)
      ? {
          competitorId: document.getElementById(`distance-participant-${index}`)
            .value,
        }
      : {}),
  }));
  try {
    validateDistancePositions(positions);
  } catch (error) {
    showEventFormMessage('distance', error.message, true);
    renderEvents();
    return;
  }
  await saveEventForm(
    'distance',
    () =>
      ApplicationInterface.saveDistanceCategoryPositions(
        ApplicationState.currentEvent.ID,
        ApplicationState.currentEventRun.ID,
        ApplicationState.distanceCategory,
        positions,
      ),
    `${ApplicationState.distanceCategory} team placings saved.`,
  );
}

/** Deliberately open the completed current run for placing corrections. */
function beginDistanceCorrection() {
  if (ApplicationState.eventRequestPending || isHistoricalSportsDayReadOnly()) {
    return;
  }
  ApplicationState.distanceCorrectionEnabled = true;
  renderEvents();
  document.getElementById('distance-position-0')?.focus();
}

/** Require all four distinct finishing positions before saving. */
function validateDistancePositions(positions) {
  const values = positions.map((position) => position.position);

  if (
    positions.length !== 4 ||
    new Set(values).size !== 4 ||
    !values.every(
      (position) =>
        Number.isInteger(position) && position >= 1 && position <= 4,
    )
  ) {
    throw new Error('Use each position from 1st to 4th exactly once.');
  }
}

/** Mark the distance run complete once both categories are ready. */
async function completeDistanceEventRun() {
  if (!ApplicationState.currentEvent || !ApplicationState.currentEventRun) {
    return;
  }

  if (
    !window.confirm(
      'Mark this distance event complete? You can correct placings later without resetting the event.',
    )
  ) {
    return;
  }

  try {
    setEventRequestPending(true);

    await ApplicationInterface.completeDistanceEventRun(
      ApplicationState.currentEvent.ID,
      ApplicationState.currentEventRun.ID,
    );

    await refreshSelectedEventPage();

    showEventMessage('Distance event marked complete.');
  } catch (error) {
    showEventMessage(error.message, true);
  } finally {
    await setEventRequestPending(false);
  }
}

/** Show the automatically formed opposing side as selections change. */
function updateDoubleTeamPreview() {
  const firstSelect = document.getElementById('double-team-side-1-team-1');

  const secondSelect = document.getElementById('double-team-side-1-team-2');

  if (!firstSelect || !secondSelect) {
    return;
  }

  const side1TeamIdentifiers = [firstSelect.value, secondSelect.value];

  Array.from(firstSelect.options).forEach((option) => {
    option.disabled =
      Boolean(option.value) && option.value === secondSelect.value;
  });

  Array.from(secondSelect.options).forEach((option) => {
    option.disabled =
      Boolean(option.value) && option.value === firstSelect.value;
  });

  const side2Teams = ApplicationState.teams.filter(
    (team) => !side1TeamIdentifiers.includes(team.ID),
  );

  const preview = document.getElementById('double-team-side-2-preview');

  if (preview) {
    preview.innerHTML =
      side2Teams.length === 2
        ? side2Teams.map((team) => EventView.renderTeamLabel(team)).join(' + ')
        : 'Choose two different Side 1 teams';
  }
}

/** Save the selected teams on the first combined side. */
async function saveDoubleTeamPairing() {
  if (
    !ApplicationState.currentEvent ||
    ApplicationState.currentEvent.EventType !== 'DOUBLE_TEAM'
  ) {
    return;
  }

  const side1TeamIdentifiers = [
    document.getElementById('double-team-side-1-team-1').value,
    document.getElementById('double-team-side-1-team-2').value,
  ];

  try {
    if (
      ApplicationState.teams.length !== 4 ||
      side1TeamIdentifiers.some((teamIdentifier) => !teamIdentifier) ||
      new Set(side1TeamIdentifiers).size !== 2
    ) {
      throw new Error('Choose two different active teams for Side 1.');
    }

    setEventRequestPending(true);

    await ApplicationInterface.saveDoubleTeamPairing(
      ApplicationState.currentEvent.ID,
      ApplicationState.currentEventRun.ID,
      side1TeamIdentifiers,
    );

    await refreshSelectedEventPage();

    showEventMessage('Combined-team pairing saved.');
  } catch (error) {
    showEventMessage(error.message, true);
  } finally {
    await setEventRequestPending(false);
  }
}

/** Save the winning combined side for this run. */
async function saveDoubleTeamWinner() {
  if (
    !ApplicationState.currentEvent ||
    !ApplicationState.currentDoubleTeamMatch
  ) {
    return;
  }

  const winnerSide = Number(
    document.getElementById('double-team-winner').value,
  );

  if (![1, 2].includes(winnerSide)) {
    showEventMessage('Choose Side 1 or Side 2 as the winner.', true);

    renderEvents();

    return;
  }

  try {
    setEventRequestPending(true);

    await ApplicationInterface.saveDoubleTeamWinner(
      ApplicationState.currentEvent.ID,
      ApplicationState.currentEventRun.ID,
      winnerSide,
    );

    await refreshSelectedEventPage();

    showEventMessage('Winning combined side saved.');
  } catch (error) {
    showEventMessage(error.message, true);
  } finally {
    await setEventRequestPending(false);
  }
}

/** Switch the visible race category and clear previous feedback. */
function selectRaceCategory(category) {
  if (
    category === ApplicationState.raceCategory ||
    !['Male', 'Female'].includes(category) ||
    !allowEventNavigation()
  ) {
    return;
  }

  ApplicationState.raceCategory = category;

  clearEventMessage();

  renderEvents();
}

/** Register active competitors as explicit entrants in the race run. */
async function startRaceEvent() {
  if (
    !ApplicationState.currentEvent ||
    ApplicationState.currentEvent.EventType !== 'HEAT_FINAL'
  ) {
    return;
  }

  try {
    setEventRequestPending(true);

    const race = await ApplicationInterface.startRaceEvent(
      ApplicationState.currentEvent.ID,
      ApplicationState.currentEventRun.ID,
    );

    await refreshSelectedEventPage();

    showEventMessage(
      `${race.entrantCount} active competitors are entered in this event.`,
    );
  } catch (error) {
    showEventMessage(error.message, true);
  } finally {
    await setEventRequestPending(false);
  }
}

/** Save selected heat winners while keeping failed or unrelated drafts intact. */
async function saveRaceHeatWinners() {
  if (
    !ApplicationState.currentEvent ||
    ApplicationState.currentEvent.EventType !== 'HEAT_FINAL' ||
    ApplicationState.eventRequestPending
  ) {
    return;
  }
  const winners = Array.from(
    document.querySelectorAll('.race-heat-control select'),
  )
    .filter((select) => select.value)
    .map((select) => ({
      teamId: select.dataset.teamIdentifier,
      competitorId: select.value,
    }));
  if (!winners.length) {
    showEventFormMessage(
      'race-heats',
      'Choose at least one heat winner to save.',
      true,
    );
    return;
  }
  await saveEventForm(
    'race-heats',
    () =>
      ApplicationInterface.saveRaceHeatWinners(
        ApplicationState.currentEvent.ID,
        ApplicationState.currentEventRun.ID,
        ApplicationState.raceCategory,
        winners,
      ),
    `${winners.length} heat winner${winners.length === 1 ? '' : 's'} saved.`,
  );
}

/** Validate and save final placings, retaining entries on all failure paths. */
async function saveRaceFinalPositions() {
  if (
    !ApplicationState.currentEvent ||
    !ApplicationState.currentRace ||
    ApplicationState.eventRequestPending
  ) {
    return;
  }
  const finalists = ApplicationState.currentRace.results.filter(
    (result) => result.CompetitionGender === ApplicationState.raceCategory,
  );
  const positions = finalists.map((result) => ({
    competitorId: result.CompetitorID,
    finalPosition: Number(
      document.getElementById(`race-final-position-${result.ID}`).value,
    ),
  }));
  try {
    validateRaceFinalPositions(positions);
  } catch (error) {
    showEventFormMessage('race-final', error.message, true);
    return;
  }
  await saveEventForm(
    'race-final',
    () =>
      ApplicationInterface.saveRaceFinalPositions(
        ApplicationState.currentEvent.ID,
        ApplicationState.currentEventRun.ID,
        ApplicationState.raceCategory,
        positions,
      ),
    `${ApplicationState.raceCategory} final positions saved.`,
  );
}

/** Require all four distinct final positions before saving. */
function validateRaceFinalPositions(positions) {
  const finalPositions = positions.map((position) => position.finalPosition);

  if (
    positions.length !== 4 ||
    new Set(finalPositions).size !== 4 ||
    !finalPositions.every(
      (position) =>
        Number.isInteger(position) && position >= 1 && position <= 4,
    )
  ) {
    throw new Error('Use each final position from 1st to 4th exactly once.');
  }
}

/** Create round-robin fixtures and refresh the event display. */
async function generateRoundRobinFixtures() {
  if (!ApplicationState.currentEvent) {
    return;
  }

  try {
    setEventRequestPending(true);

    await ApplicationInterface.createRoundRobinFixtures(
      ApplicationState.currentEvent.ID,
      ApplicationState.currentEventRun.ID,
    );

    await refreshSelectedEventPage();

    showEventMessage('Round robin fixtures are ready.');
  } catch (error) {
    showEventMessage(error.message, true);
  } finally {
    await setEventRequestPending(false);
  }
}

/** Validate the pairings, create fixtures and refresh the display. */
async function generateTournamentFixtures() {
  if (
    !ApplicationState.currentEvent ||
    ApplicationState.currentEvent.EventType !== 'TOURNAMENT'
  ) {
    return;
  }

  const teamIdentifiers = [
    'tournament-semi-1-team-1',
    'tournament-semi-1-team-2',
    'tournament-semi-2-team-1',
    'tournament-semi-2-team-2',
  ].map((identifier) => document.getElementById(identifier).value);

  try {
    validateTournamentPairings(teamIdentifiers);

    setEventRequestPending(true);

    await ApplicationInterface.createTournamentFixtures(
      ApplicationState.currentEvent.ID,
      ApplicationState.currentEventRun.ID,
      teamIdentifiers,
    );

    await refreshSelectedEventPage();

    showEventMessage('Tournament semi-finals created.');
  } catch (error) {
    showEventMessage(error.message, true);
  } finally {
    await setEventRequestPending(false);
  }
}

/** Require exactly four different teams across the two semi-finals. */
function validateTournamentPairings(teamIdentifiers) {
  if (ApplicationState.teams.length !== 4) {
    throw new Error('A tournament requires exactly four active teams.');
  }

  if (teamIdentifiers.some((teamIdentifier) => !teamIdentifier)) {
    throw new Error('Assign all four active teams to the semi-finals.');
  }

  if (new Set(teamIdentifiers).size !== 4) {
    throw new Error('Each team must appear exactly once.');
  }
}

/** Prevent selecting the same team in multiple pairing controls. */
function updateTournamentPairingOptions() {
  const selectIdentifiers = [
    'tournament-semi-1-team-1',
    'tournament-semi-1-team-2',
    'tournament-semi-2-team-1',
    'tournament-semi-2-team-2',
  ];

  const selects = selectIdentifiers.map((identifier) =>
    document.getElementById(identifier),
  );

  const selectedTeamIdentifiers = selects.map((select) => select.value);

  selects.forEach((select) => {
    Array.from(select.options).forEach((option) => {
      option.disabled = FormBehaviour.shouldDisableTournamentOption(
        option.value,
        select.value,
        selectedTeamIdentifiers,
      );
    });
  });
}

/** Save the selected fixture winner and reload progression and status. */
async function saveMatchWinner(matchIdentifier, winnerIdentifier) {
  if (!winnerIdentifier) {
    return;
  }

  try {
    setEventRequestPending(true);

    await ApplicationInterface.updateMatchWinner(
      matchIdentifier,
      winnerIdentifier,
      ApplicationState.currentEventRun.ID,
    );

    await refreshSelectedEventPage();

    showEventMessage('Match winner saved.');
  } catch (error) {
    showEventMessage(error.message, true);
  } finally {
    await setEventRequestPending(false);
  }
}
