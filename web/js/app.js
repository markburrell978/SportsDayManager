/**
 * ==========================================================
 * Sports Day Manager
 *
 * File: app.js
 *
 * Organiser application state, start-up, navigation and confirmation notices.
 * ==========================================================
 */

'use strict';

const ApplicationState = {
  currentPage: 'leaderboard',

  sportsDays: [],

  currentSportsDay: null,
  sportsDayRequestPending: false,

  competitors: [],

  filteredCompetitors: [],

  lastCreatedCompetitorTeamIdentifier: null,

  teams: [],

  leaderboard: [],

  leaderboardLoading: false,

  leaderboardError: '',

  confirmationStatus: null,

  confirmationError: '',

  events: [],

  currentEvent: null,

  currentEventRun: null,

  eventViewMode: 'current',

  currentEventHistory: null,

  eventHistoryLoading: false,

  eventHistoryError: '',

  currentPointsProfile: null,

  pointProfilesByIdentifier: {},

  pointProfiles: [],

  editingPointProfileIdentifier: null,

  pointProfileMessage: '',

  pointProfileMessageIsError: false,

  currentMatches: [],

  currentRace: null,

  currentDoubleTeamMatch: null,

  currentDistance: null,

  distanceCategory: 'Male',

  distanceCorrectionEnabled: false,

  eventFormFeedback: {},

  raceCategory: 'Male',

  eventRequestPending: false,

  eventPageRefreshedDuringRequest: false,

  eventMessage: '',

  eventMessageIsError: false,
};

window.addEventListener('load', initialise);

/** Register screen controls and start the organiser session workflow. */
async function initialise() {
  registerNavigation();

  registerCompetitorEvents();

  registerEventManagementEvents();

  registerSportsDayEvents();

  registerBackupEvents();

  registerEventDraftProtection();

  const restoredLocation = window.PageLocation?.read([
    'leaderboard',
    'competitors',
    'events',
    'settings',
  ]);
  await Session.start(async (sportsDays) => {
    setSportsDays(sportsDays, restoredLocation?.sportsDayIdentifier);
    await showPage(restoredLocation?.page || 'leaderboard');
  }, allowEventNavigation);
}

/**
 * Navigation
 */
function registerNavigation() {
  document
    .getElementById('nav-leaderboard')
    .addEventListener('click', () => showPage('leaderboard'));

  document
    .getElementById('nav-competitors')
    .addEventListener('click', () => showPage('competitors'));

  document
    .getElementById('nav-events')
    .addEventListener('click', () => showPage('events'));

  document
    .getElementById('nav-settings')
    .addEventListener('click', () => showPage('settings'));
}

/** Display the requested tab and load the data it needs. */
async function showPage(page) {
  if (!allowEventNavigation()) {
    return false;
  }
  ApplicationState.currentPage = page;

  document.querySelectorAll('.page').forEach((section) => {
    section.classList.add('hidden');
  });

  document.getElementById(`page-${page}`).classList.remove('hidden');

  updateNavigation(page);
  rememberPageLocation();

  if (page === 'leaderboard') {
    await loadLeaderboard();
  }

  if (page === 'competitors') {
    await loadCompetitors();
  }

  if (page === 'events') {
    await loadEvents();
  }

  if (page === 'settings') {
    await loadPointProfiles();
  }
  rememberPageLocation();
  return true;
}

/** Save only the selected screen and record identifiers for refreshes and bookmarks. */
function rememberPageLocation() {
  const previousLocation = window.PageLocation?.read(['events']);
  const previousEventIdentifier =
    previousLocation?.sportsDayIdentifier ===
    ApplicationState.currentSportsDay?.ID
      ? previousLocation?.eventIdentifier || ''
      : '';
  window.PageLocation?.write({
    page: ApplicationState.currentPage,
    sportsDayIdentifier: ApplicationState.currentSportsDay?.ID || '',
    eventIdentifier:
      ApplicationState.currentPage === 'events'
        ? ApplicationState.currentEvent?.ID || previousEventIdentifier
        : '',
  });
}

/**
 * Highlight active page
 */
function updateNavigation(page) {
  document.querySelectorAll('nav button').forEach((button) => {
    button.classList.remove('active');
  });

  document.getElementById(`nav-${page}`).classList.add('active');
}

/** Refresh saved-result warnings while retaining a visible failure state. */
async function refreshConfirmationStatus() {
  try {
    ApplicationState.confirmationStatus =
      await ApplicationInterface.getConfirmationStatus();
    ApplicationState.confirmationError = '';
  } catch {
    ApplicationState.confirmationError =
      'Could not check for unconfirmed results. Refresh this tab to try again.';
  }
  renderConfirmationNotices();
}

/** Update both tab banners from the same confirmation snapshot. */
function renderConfirmationNotices() {
  const markup = EventView.renderConfirmationBanner(
    ApplicationState.confirmationStatus,
    ApplicationState.confirmationError,
  );
  for (const identifier of [
    'events-confirmation-notice',
    'leaderboard-confirmation-notice',
  ]) {
    const container = document.getElementById(identifier);
    if (container) {
      container.innerHTML = markup;
    }
  }
}

/** Overlay pending-change metadata without changing the API run object. */
function currentRunWithConfirmation() {
  if (!ApplicationState.currentEventRun) {
    return null;
  }
  const status = ApplicationState.confirmationStatus?.find(
    (item) => item.EventRunID === ApplicationState.currentEventRun.ID,
  );
  return status
    ? {
        ...ApplicationState.currentEventRun,
        NeedsConfirmation: status.NeedsConfirmation,
      }
    : ApplicationState.currentEventRun;
}

/** Open an affected event and focus its available confirmation action. */
async function openPendingEvent(eventIdentifier) {
  if (!(await showPage('events'))) {
    return;
  }
  await selectEvent(eventIdentifier);
  document.getElementById('event-details').scrollIntoView({ block: 'start' });
  document
    .getElementById('btn-confirm-results')
    ?.focus({ preventScroll: true });
}
