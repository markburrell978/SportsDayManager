/**
 * ==========================================================
 * Sports Day Manager
 *
 * File: app-events.js
 *
 * Events tab: loading, selection, settings, history, drafts, reset and confirmation.
 * ==========================================================
 */

'use strict';

/**
 * Events
 */
async function loadEvents() {
  try {
    const restoredLocation = window.PageLocation?.read(['events']);
    const restoredEvent =
      restoredLocation?.sportsDayIdentifier ===
      ApplicationState.currentSportsDay?.ID
        ? restoredLocation?.eventIdentifier || ''
        : '';
    const pageData = await ApplicationInterface.getEventsPage(
      ApplicationState.currentEvent?.ID || restoredEvent,
    );
    applyEventsPageData(pageData);
    clearEventMessage();
  } catch (error) {
    showEventMessage(`This event could not be loaded: ${error.message}`, true);
  }

  renderEvents();

  if (ApplicationState.eventViewMode === 'history') {
    await openEventHistory();
  }
}

/** Apply one combined Events response to the existing rendering state. */
function applyEventsPageData(pageData) {
  if (ApplicationState.currentEventRun?.ID !== pageData.currentEventRun?.ID) {
    ApplicationState.distanceCorrectionEnabled = false;
    ApplicationState.eventFormFeedback = {};
  }
  ApplicationState.events = pageData.events;
  ApplicationState.teams = pageData.teams;
  ApplicationState.pointProfiles = pageData.pointProfiles;
  ApplicationState.pointProfilesByIdentifier = Object.fromEntries(
    pageData.pointProfiles.map((profile) => [profile.ID, profile]),
  );
  ApplicationState.confirmationStatus = pageData.confirmationStatus;
  ApplicationState.confirmationError = '';
  ApplicationState.currentEvent = pageData.selectedEvent;
  ApplicationState.currentEventRun = pageData.currentEventRun;
  ApplicationState.currentPointsProfile = pageData.currentPointsProfile;
  ApplicationState.currentMatches = pageData.matches;
  ApplicationState.currentRace = pageData.race;
  ApplicationState.currentDoubleTeamMatch = pageData.doubleTeamMatch;
  ApplicationState.currentDistance = pageData.distance;
  if (ApplicationState.currentEvent && ApplicationState.currentEventRun) {
    ApplicationState.currentEvent.Status =
      ApplicationState.currentEventRun.Status;
  }
  if (!ApplicationState.currentEvent) {
    ApplicationState.eventViewMode = 'current';
    ApplicationState.currentEventHistory = null;
  }
  renderConfirmationNotices();
  if (ApplicationState.currentPage === 'events') {
    rememberPageLocation();
  }
}

/** Refresh the selected event and all supporting data with one API request. */
async function refreshSelectedEventPage() {
  if (!ApplicationState.currentEvent) {
    return;
  }

  const pageData = await ApplicationInterface.getEventsPage(
    ApplicationState.currentEvent.ID,
  );
  applyEventsPageData(pageData);
  ApplicationState.eventPageRefreshedDuringRequest = true;
}

/** Render the event list and the selected current or historical run. */
function renderEvents() {
  EventDrafts.capture(document);
  const settingsExpanded =
    document.getElementById('event-configuration')?.open === true;
  EventView.renderEventTable(
    ApplicationState.events,
    ApplicationState.currentEvent,
    ApplicationState.pointProfiles,
  );

  EventView.renderEventDetails(
    ApplicationState.currentEvent,
    ApplicationState.currentPointsProfile,
    ApplicationState.currentMatches,
    ApplicationState.teams,
    ApplicationState.eventRequestPending,
    ApplicationState.eventMessage,
    ApplicationState.eventMessageIsError,
    currentRunWithConfirmation(),
    ApplicationState.currentRace,
    ApplicationState.raceCategory,
    ApplicationState.currentDoubleTeamMatch,
    ApplicationState.currentDistance,
    ApplicationState.distanceCategory,
    ApplicationState.eventViewMode,
    ApplicationState.currentEventHistory,
    ApplicationState.eventHistoryLoading,
    ApplicationState.eventHistoryError,
    ApplicationState.pointProfiles,
    ApplicationState.distanceCorrectionEnabled,
  );

  bindEventDrafts();
  const settings = document.getElementById('event-configuration');
  if (settings) {
    settings.open = settingsExpanded || EventDrafts.hasDraft('settings');
  }
  for (const [name, feedback] of Object.entries(
    ApplicationState.eventFormFeedback,
  )) {
    renderEventFormMessage(name, feedback);
  }
  protectHistoricalSportsDay();
}

/** Register event creation controls that are independent of event engines. */
function registerEventManagementEvents() {
  document
    .getElementById('btn-add-event')
    .addEventListener('click', openEventModal);
  document
    .getElementById('btn-cancel-event')
    .addEventListener('click', closeEventModal);
  document
    .getElementById('btn-save-event')
    .addEventListener('click', createEvent);
}

/** Open a clean event form using the currently loaded point profiles. */
function openEventModal() {
  const profileSelect = document.getElementById('new-event-point-profile');
  profileSelect.innerHTML = ApplicationState.pointProfiles
    .map(
      (profile) =>
        `<option value="${EventView.escapeHtml(profile.ID)}">${EventView.escapeHtml(profile.Name)}</option>`,
    )
    .join('');
  document.getElementById('new-event-name').value = '';
  document.getElementById('new-event-format').value = 'ROUND_ROBIN';
  document.getElementById('new-event-enabled').checked = true;
  document.getElementById('new-event-message').textContent = '';
  document.getElementById('event-modal').classList.remove('hidden');
}

/** Close the event creation form. */
function closeEventModal() {
  document.getElementById('event-modal').classList.add('hidden');
}

/** Validate and create an event in the selected Sports Day. */
async function createEvent() {
  const saveButton = document.getElementById('btn-save-event');
  const message = document.getElementById('new-event-message');
  const event = {
    Name: document.getElementById('new-event-name').value.trim(),
    EventType: document.getElementById('new-event-format').value,
    PointsProfileID: document.getElementById('new-event-point-profile').value,
    Enabled: document.getElementById('new-event-enabled').checked,
  };

  if (!event.Name || !event.PointsProfileID) {
    message.className = 'error';
    message.textContent = 'Enter a name and choose a point profile.';
    return;
  }

  try {
    saveButton.disabled = true;
    const createdEvent = await ApplicationInterface.createEvent(event);
    closeEventModal();
    await selectEventAfterRefresh(createdEvent.ID);
    showEventMessage('Event created.');
    renderEvents();
  } catch (error) {
    message.className = 'error';
    message.textContent = error.message;
  } finally {
    saveButton.disabled = false;
  }
}

/** Refresh Events and retain a requested selection. */
async function selectEventAfterRefresh(eventIdentifier) {
  const pageData = await ApplicationInterface.getEventsPage(eventIdentifier);
  applyEventsPageData(pageData);
}

/** Save the selected event's editable name, profile and enabled state. */
async function saveEventConfiguration() {
  if (!ApplicationState.currentEvent || ApplicationState.eventRequestPending) {
    return;
  }
  const eventUpdates = {
    ID: ApplicationState.currentEvent.ID,
    Name: document.getElementById('event-name').value.trim(),
    PointsProfileID: document.getElementById('event-point-profile').value,
    Enabled: document.getElementById('event-enabled').checked,
  };
  await saveEventForm(
    'settings',
    () => ApplicationInterface.updateEvent(eventUpdates),
    'Event settings saved.',
  );
}

/** Clear the previous selection and load all data for the chosen event. */
async function selectEvent(identifier) {
  if (!allowEventNavigation()) {
    return;
  }
  ApplicationState.distanceCorrectionEnabled = false;
  const event = ApplicationState.events.find((item) => item.ID === identifier);

  if (!event) {
    return;
  }

  ApplicationState.currentEvent = event;
  rememberPageLocation();

  ApplicationState.eventViewMode = 'current';

  ApplicationState.currentEventHistory = null;

  ApplicationState.eventHistoryError = '';

  clearEventMessage();

  ApplicationState.currentPointsProfile = null;

  ApplicationState.currentEventRun = null;

  ApplicationState.currentMatches = [];

  ApplicationState.currentRace = null;

  ApplicationState.currentDoubleTeamMatch = null;

  ApplicationState.currentDistance = null;

  ApplicationState.eventRequestPending = true;

  ApplicationState.eventMessage = 'Loading event data...';

  renderEvents();

  try {
    const pageData = await ApplicationInterface.getEventsPage(identifier);
    applyEventsPageData(pageData);

    clearEventMessage();
  } catch (error) {
    showEventMessage(`This event could not be loaded: ${error.message}`, true);
  } finally {
    ApplicationState.eventRequestPending = false;

    renderEvents();
  }
}

/** Switch the selected event from history to its editable current run. */
function showCurrentEventView() {
  ApplicationState.eventViewMode = 'current';

  renderEvents();
}

/** Load read-only history with explicit loading and retry feedback. */
async function openEventHistory() {
  if (!allowEventNavigation() || !ApplicationState.currentEvent) {
    return;
  }

  ApplicationState.eventViewMode = 'history';

  ApplicationState.eventHistoryLoading = true;

  ApplicationState.eventHistoryError = '';

  ApplicationState.currentEventHistory = null;

  renderEvents();

  try {
    ApplicationState.currentEventHistory =
      await ApplicationInterface.getEventHistory(
        ApplicationState.currentEvent.ID,
      );
  } catch (error) {
    ApplicationState.eventHistoryError = error.message;
  } finally {
    ApplicationState.eventHistoryLoading = false;

    renderEvents();
  }
}

/** Define the currently visible forms using their stable field identities. */
function bindEventDrafts() {
  if (
    !ApplicationState.currentEvent ||
    !ApplicationState.currentEventRun ||
    ApplicationState.eventViewMode !== 'current'
  ) {
    EventDrafts.unbind();
    return;
  }
  const groups = [
    {
      name: 'settings',
      fields: [
        { identifier: 'event-name', property: 'value' },
        { identifier: 'event-point-profile', property: 'value' },
        { identifier: 'event-enabled', property: 'checked' },
      ],
    },
  ];
  if (ApplicationState.currentEvent.EventType === 'DISTANCE') {
    groups.push({
      name: 'distance',
      category: ApplicationState.distanceCategory,
      fields: ApplicationState.teams
        .flatMap((team, index) => [
          {
            identifier: `distance-position-${index}`,
            property: 'value',
            identity: team.ID,
          },
          {
            identifier: `distance-participant-${index}`,
            property: 'value',
            identity: team.ID,
          },
        ])
        .filter((field) => document.getElementById(field.identifier)),
    });
  }
  if (ApplicationState.currentEvent.EventType === 'HEAT_FINAL') {
    groups.push({
      name: 'race-heats',
      category: ApplicationState.raceCategory,
      fields: ApplicationState.teams
        .map((team, index) => ({
          identifier: `race-heat-winner-${index}`,
          property: 'value',
          identity: team.ID,
        }))
        .filter((field) => document.getElementById(field.identifier)),
    });
    groups.push({
      name: 'race-final',
      category: ApplicationState.raceCategory,
      fields: (ApplicationState.currentRace?.results || [])
        .filter(
          (result) =>
            result.CompetitionGender === ApplicationState.raceCategory,
        )
        .map((result) => ({
          identifier: `race-final-position-${result.ID}`,
          property: 'value',
          identity: result.CompetitorID,
        })),
    });
  }
  EventDrafts.bind(
    {
      sportsDayIdentifier: ApplicationState.currentSportsDay?.ID || 'legacy',
      eventIdentifier: ApplicationState.currentEvent.ID,
      runIdentifier: ApplicationState.currentEventRun.ID,
    },
    groups,
    document,
  );
}

/** Ask before discarding unsaved event entries, and block navigation during saves. */
function allowEventNavigation() {
  if (
    ApplicationState.eventRequestPending ||
    ApplicationState.sportsDayRequestPending
  ) {
    return false;
  }
  if (!EventDrafts.hasChanges(document)) {
    return true;
  }
  if (
    !window.confirm(
      'You have unsaved event entries. Discard them and continue? Choose Cancel to keep working.',
    )
  ) {
    return false;
  }
  EventDrafts.discard(document);
  return true;
}

/** Capture edits as they happen and guard reloads or closing the browser tab. */
function registerEventDraftProtection() {
  const container = document.getElementById('event-details');
  for (const eventName of ['input', 'change']) {
    container.addEventListener(eventName, () => EventDrafts.capture(document));
  }
  window.addEventListener('beforeunload', (event) => {
    if (
      ApplicationState.eventRequestPending ||
      EventDrafts.hasChanges(document)
    ) {
      event.preventDefault();
      event.returnValue = '';
    }
  });
}

/** Render escaped text feedback beside the corresponding form. */
function renderEventFormMessage(name, feedback) {
  const identifiers = {
    settings: 'event-configuration-message',
    distance: 'distance-message',
    'race-heats': 'race-heat-message',
    'race-final': 'race-final-message',
  };
  const container = document.getElementById(identifiers[name]);
  if (container) {
    container.textContent = feedback.message;
    container.className = `event-form-message ${feedback.isError ? 'error' : 'success'}`;
  }
}

/** Retain nearby feedback through pending-state redraws. */
function showEventFormMessage(name, message, isError = false) {
  const feedback = { message, isError };
  ApplicationState.eventFormFeedback[name] = feedback;
  showEventMessage(message, isError);
  renderEventFormMessage(name, feedback);
}

/** Keep acknowledged form data visible even if the following page refresh fails. */
function applyAcknowledgedEventForm(name, savedData) {
  if (!savedData) {
    return;
  }
  if (name === 'settings') {
    ApplicationState.currentEvent = savedData;
    ApplicationState.currentPointsProfile =
      ApplicationState.pointProfilesByIdentifier[savedData.PointsProfileID] ||
      null;
    ApplicationState.events = ApplicationState.events.map((event) =>
      event.ID === savedData.ID ? savedData : event,
    );
  } else if (name === 'distance') {
    ApplicationState.currentDistance = savedData;
  } else {
    ApplicationState.currentRace = savedData;
  }
}

/** Save one form and distinguish a rejected write from a failed subsequent refresh. */
async function saveEventForm(name, save, successMessage) {
  if (ApplicationState.eventRequestPending) {
    return;
  }
  EventDrafts.capture(document);
  let acknowledged = false;
  await setEventRequestPending(true);
  try {
    const savedData = await save();
    acknowledged = true;
    applyAcknowledgedEventForm(name, savedData);
    EventDrafts.accept(name, document);
    if (name === 'distance') {
      ApplicationState.distanceCorrectionEnabled = false;
    }
    await refreshSelectedEventPage();
    showEventFormMessage(name, successMessage);
  } catch (error) {
    showEventFormMessage(
      name,
      acknowledged
        ? `${successMessage} The refreshed view could not be loaded. Refresh this tab to check the saved values.`
        : error.message,
      true,
    );
  } finally {
    await setEventRequestPending(false);
  }
}

/** Disable event controls and refresh warnings after an incomplete request. */
async function setEventRequestPending(isPending) {
  if (!isPending && !ApplicationState.eventPageRefreshedDuringRequest) {
    await refreshConfirmationStatus();
  }

  ApplicationState.eventRequestPending = isPending;

  if (!isPending) {
    ApplicationState.eventPageRefreshedDuringRequest = false;
  }

  if (isPending) {
    ApplicationState.eventPageRefreshedDuringRequest = false;

    ApplicationState.eventMessage = 'Saving changes...';

    ApplicationState.eventMessageIsError = false;
  }

  renderEvents();
}

/** Store event feedback for the next render. */
function showEventMessage(message, isError = false) {
  ApplicationState.eventMessage = message;

  ApplicationState.eventMessageIsError = isError;
}

/** Clear prior event feedback before another interaction. */
function clearEventMessage() {
  ApplicationState.eventFormFeedback = {};
  ApplicationState.eventMessage = '';

  ApplicationState.eventMessageIsError = false;
}

/** Confirm the reset with the organiser and load the new current run. */
async function resetCurrentEvent() {
  if (
    !allowEventNavigation() ||
    !ApplicationState.currentEvent ||
    !ApplicationState.currentEventRun
  ) {
    return;
  }

  const confirmed = window.confirm(
    'Reset this event and start a new run? Existing data will be kept in history.',
  );

  if (!confirmed) {
    return;
  }

  try {
    setEventRequestPending(true);

    const newRun = await ApplicationInterface.resetEvent(
      ApplicationState.currentEvent.ID,
      ApplicationState.currentEventRun.ID,
    );

    await refreshSelectedEventPage();

    showEventMessage(
      `Event reset successfully. Run ${newRun.RunNumber} is ready.`,
    );
  } catch (error) {
    showEventMessage(error.message, true);
  } finally {
    await setEventRequestPending(false);
  }
}

/** Publish the current run’s placings and refresh confirmation feedback. */
async function confirmCurrentEventResults() {
  if (!allowEventNavigation()) {
    return;
  }
  if (
    !ApplicationState.currentEvent ||
    !ApplicationState.currentEventRun ||
    ApplicationState.currentEventRun.Status !== 'COMPLETE'
  ) {
    return;
  }

  try {
    setEventRequestPending(true);

    const confirmation = await ApplicationInterface.confirmEventResults(
      ApplicationState.currentEvent.ID,
      ApplicationState.currentEventRun.ID,
    );

    ApplicationState.currentEventRun.ResultsConfirmed = true;

    ApplicationState.currentEventRun.ConfirmedResultCount =
      confirmation.resultCount;

    await refreshSelectedEventPage();

    showEventMessage(confirmation.message || 'Results confirmed.');
  } catch (error) {
    showEventMessage(error.message, true);
  } finally {
    await setEventRequestPending(false);
  }
}
