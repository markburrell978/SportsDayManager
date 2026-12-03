/**
 * ==========================================================
 * Sports Day Manager
 *
 * File: app-sports-days.js
 *
 * Sports Day selection, creation, deletion, activation and historical editing.
 * ==========================================================
 */

'use strict';

/** Populate the annual Sports Day selector and select the active entry. */
function setSportsDays(sportsDays, selectedIdentifier = null) {
  ApplicationState.sportsDays = sportsDays;
  ApplicationState.currentSportsDay =
    sportsDays.find((sportsDay) => sportsDay.ID === selectedIdentifier) ||
    sportsDays.find((sportsDay) => sportsDay.Active) ||
    null;
  ApplicationInterface.selectSportsDay(ApplicationState.currentSportsDay?.ID);
  const selector = document.getElementById('sports-day-selector');
  selector.innerHTML = EventView.renderSportsDayOptions(sportsDays);
  selector.value = ApplicationState.currentSportsDay?.ID || '';
  updateHistoricalEditingControls();
  updateSportsDayDeletionControls();
  updateCurrentSportsDayControls();
}

/** Distinguish the day being viewed from the day shared with participants. */
function updateCurrentSportsDayControls() {
  const settings = document.getElementById('current-sports-day-settings');
  if (!settings) {
    return;
  }
  const selected = ApplicationState.currentSportsDay;
  const active = ApplicationState.sportsDays.find(
    (sportsDay) => sportsDay.Active,
  );
  settings.hidden = false;
  document.getElementById('current-sports-day-name').textContent =
    active?.Name || 'None';
  document.getElementById('selected-sports-day-name').textContent =
    selected?.Name || 'None';
  const button = document.getElementById('btn-set-current-sports-day');
  button.disabled =
    !selected || selected.Active || ApplicationState.sportsDayRequestPending;
  button.textContent = selected?.Active
    ? 'This Sports Day is current'
    : 'Make current';
}

/** Activate the selected existing day and retain acknowledged state if refreshing fails. */
async function makeSelectedSportsDayCurrent() {
  if (
    !allowEventNavigation() ||
    !ApplicationState.currentSportsDay ||
    ApplicationState.currentSportsDay.Active
  ) {
    return;
  }
  const message = document.getElementById('current-sports-day-message');
  const selectedName = ApplicationState.currentSportsDay.Name;
  const controls = [
    'sports-day-selector',
    'btn-create-sports-day',
    'btn-delete-sports-day',
    'btn-toggle-historical-editing',
  ]
    .map((identifier) => document.getElementById(identifier))
    .filter(Boolean);
  const previousDisabled = new Map(
    controls.map((control) => [control, control.disabled]),
  );
  let acknowledged = false;
  ApplicationState.sportsDayRequestPending = true;
  for (const control of controls) {
    control.disabled = true;
  }
  updateCurrentSportsDayControls();
  message.className = '';
  message.textContent = 'Updating current Sports Day...';
  try {
    const updated = await ApplicationInterface.setCurrentSportsDay();
    acknowledged = true;
    setSportsDays(updated.SportsDays, updated.ID);
    clearSportsDayState();
    await loadPointProfiles();
    message.className = 'success';
    message.textContent = `${selectedName} is now current. The tournament view will show it on the next refresh.`;
  } catch (error) {
    message.className = 'error';
    message.textContent = acknowledged
      ? `${selectedName} is now current. The refreshed view could not be loaded. Refresh this tab to check it.`
      : error.message;
  } finally {
    ApplicationState.sportsDayRequestPending = false;
    for (const control of controls) {
      control.disabled = previousDisabled.get(control);
    }
    if (acknowledged) {
      updateSportsDayDeletionControls();
    }
    updateCurrentSportsDayControls();
  }
}

/** Report whether the selected historical Sports Day is protected from edits. */
function isHistoricalSportsDayReadOnly() {
  return (
    ApplicationState.currentSportsDay?.Active === false &&
    !ApplicationInterface.historicalEditingEnabled
  );
}

/** Reflect temporary historical editing in the Settings switch and shared banner. */
function updateHistoricalEditingControls() {
  const isHistorical = ApplicationState.currentSportsDay?.Active === false;
  const editingEnabled =
    isHistorical && ApplicationInterface.historicalEditingEnabled === true;
  const banner = document.getElementById('historical-sports-day-banner');
  banner.hidden = !isHistorical;
  banner.textContent = editingEnabled
    ? 'Editing is enabled for this historical Sports Day. Switching Sports Days will restore read-only mode.'
    : 'You are viewing a historical Sports Day. Its records are read-only. Enable editing in Settings to make corrections.';
  document.getElementById('historical-editing-settings').hidden = !isHistorical;
  document.getElementById('historical-editing-name').textContent =
    ApplicationState.currentSportsDay?.Name || '';
  const toggle = document.getElementById('btn-toggle-historical-editing');
  toggle.setAttribute('aria-checked', String(editingEnabled));
  toggle.textContent = editingEnabled
    ? 'Editing on — restore read-only'
    : 'Editing off — enable editing';
  document.getElementById('btn-add-competitor').disabled =
    isHistoricalSportsDayReadOnly();
  document.getElementById('btn-add-event').disabled =
    isHistoricalSportsDayReadOnly();
}

/** Toggle temporary correction access without changing the current Sports Day. */
function toggleHistoricalEditing() {
  if (!allowEventNavigation()) {
    return;
  }
  if (ApplicationState.currentSportsDay?.Active !== false) {
    return;
  }
  ApplicationInterface.setHistoricalEditing(
    !ApplicationInterface.historicalEditingEnabled,
  );
  updateHistoricalEditingControls();
  renderPointProfiles();
  if (ApplicationState.currentEvent) {
    renderEvents();
  }
}

/** Clear screen caches when switching annual Sports Days. */
function clearSportsDayState() {
  EventDrafts.discard(document);
  EventDrafts.unbind();
  ApplicationState.distanceCorrectionEnabled = false;
  ApplicationState.eventFormFeedback = {};
  ApplicationState.competitors = [];
  ApplicationState.filteredCompetitors = [];
  ApplicationState.lastCreatedCompetitorTeamIdentifier = null;
  ApplicationState.teams = [];
  ApplicationState.leaderboard = [];
  ApplicationState.confirmationStatus = null;
  ApplicationState.events = [];
  ApplicationState.currentEvent = null;
  ApplicationState.currentEventRun = null;
  ApplicationState.eventPageRefreshedDuringRequest = false;
  ApplicationState.currentEventHistory = null;
  ApplicationState.pointProfiles = [];
  ApplicationState.pointProfilesByIdentifier = {};
  document.getElementById('leaderboard').textContent = 'Loading leaderboard...';
  document.getElementById('competitors').textContent = 'Loading competitors...';
  document.getElementById('events').textContent = 'Loading events...';
  document.getElementById('event-details').replaceChildren();
  document.getElementById('point-profile-manager').textContent =
    'Loading point profiles...';
  document.getElementById('leaderboard-confirmation-notice').replaceChildren();
  document.getElementById('events-confirmation-notice').replaceChildren();
}

/** Disable mutation controls while retaining historical navigation and filters. */
function protectHistoricalSportsDay() {
  if (!isHistoricalSportsDayReadOnly()) {
    return;
  }
  document
    .querySelectorAll(
      '#page-events button:not(.read-only-navigation), ' +
        '#page-events input, #page-events select, ' +
        '#competitors button, ' +
        '#point-profile-manager button, #point-profile-manager input',
    )
    .forEach((control) => {
      control.disabled = true;
    });
}

/** Register annual Sports Day selection and creation controls. */
function registerSportsDayEvents() {
  document
    .getElementById('btn-set-current-sports-day')
    .addEventListener('click', makeSelectedSportsDayCurrent);
  document
    .getElementById('btn-toggle-historical-editing')
    .addEventListener('click', toggleHistoricalEditing);
  document
    .getElementById('sports-day-selector')
    .addEventListener('change', async (event) => {
      if (!allowEventNavigation()) {
        event.target.value = ApplicationState.currentSportsDay?.ID || '';
        return;
      }
      setSportsDays(ApplicationState.sportsDays, event.target.value);
      clearSportsDayState();
      await showPage(ApplicationState.currentPage);
    });
  document
    .getElementById('btn-create-sports-day')
    .addEventListener('click', createNewSportsDay);
  document
    .getElementById('delete-sports-day-name')
    .addEventListener('input', updateSportsDayDeletionConfirmation);
  document
    .getElementById('btn-delete-sports-day')
    .addEventListener('click', deleteSelectedSportsDay);
  document
    .getElementById('btn-open-tournament-view')
    .addEventListener('click', openTournamentView);
  document.getElementById('tournament-view-address').textContent =
    tournamentViewAddress();
}

/** Return the Tournament view's full web address, next to this page. */
function tournamentViewAddress() {
  return new URL('participants.html', location.href).href;
}

/** Open the Tournament view in a new tab that cannot control this page. */
function openTournamentView() {
  window.open(tournamentViewAddress(), '_blank', 'noopener');
}

/** Reset the guarded deletion controls for the selected Sports Day. */
function updateSportsDayDeletionControls() {
  const dangerZone = document.getElementById('sports-day-danger-zone');
  const input = document.getElementById('delete-sports-day-name');
  const confirmationName = document.getElementById(
    'delete-sports-day-confirmation-name',
  );
  const message = document.getElementById('delete-sports-day-message');
  const selectedName = ApplicationState.currentSportsDay?.Name || '';

  dangerZone.hidden = ApplicationState.sportsDays.length <= 1 || !selectedName;
  confirmationName.textContent = selectedName;
  input.value = '';
  message.textContent = '';
  message.className = '';
  updateSportsDayDeletionConfirmation();
}

/** Enable deletion only after the exact selected name has been entered. */
function updateSportsDayDeletionConfirmation() {
  const enteredName = document.getElementById('delete-sports-day-name').value;
  const selectedName = ApplicationState.currentSportsDay?.Name || '';

  document.getElementById('btn-delete-sports-day').disabled =
    !FormBehaviour.isSportsDayDeletionConfirmed(enteredName, selectedName);
}

/** Delete the selected Sports Day and switch to the remaining active entry. */
async function deleteSelectedSportsDay() {
  if (!allowEventNavigation()) {
    return;
  }
  const input = document.getElementById('delete-sports-day-name');
  const button = document.getElementById('btn-delete-sports-day');
  const message = document.getElementById('delete-sports-day-message');
  const deletedName = ApplicationState.currentSportsDay?.Name || '';

  button.disabled = true;
  message.textContent = '';
  message.className = '';

  try {
    await ApplicationInterface.deleteSportsDay(input.value);
    const sportsDays = await ApplicationInterface.getSportsDays();
    setSportsDays(sportsDays);
    clearSportsDayState();
    await showPage('settings');
    message.className = 'success';
    message.textContent = `${deletedName} was deleted.`;
  } catch (error) {
    message.className = 'error';
    message.textContent = error.message;
    updateSportsDayDeletionConfirmation();
  }
}

/** Create a clean active Sports Day from the selected reusable setup. */
async function createNewSportsDay() {
  if (!allowEventNavigation()) {
    return;
  }
  const input = document.getElementById('new-sports-day-name');
  const button = document.getElementById('btn-create-sports-day');
  const message = document.getElementById('sports-day-message');
  button.disabled = true;
  message.className = '';
  message.textContent = '';
  try {
    const created = await ApplicationInterface.createSportsDay(input.value);
    const sportsDays = await ApplicationInterface.getSportsDays();
    setSportsDays(sportsDays, created.ID);
    clearSportsDayState();
    input.value = '';
    message.textContent = `${created.Name} is ready with an empty competitor list.`;
    await showPage('competitors');
  } catch (error) {
    message.className = 'error';
    message.textContent = error.message;
  } finally {
    button.disabled = false;
  }
}
