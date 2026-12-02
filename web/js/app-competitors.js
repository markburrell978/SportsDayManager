/**
 * ==========================================================
 * Sports Day Manager
 *
 * File: app-competitors.js
 *
 * Competitors tab.
 * ==========================================================
 */

'use strict';

/**
 * Competitors
 */
async function loadCompetitors() {
  const pageData = await ApplicationInterface.getCompetitorsPage();

  ApplicationState.competitors = pageData.competitors;

  ApplicationState.teams = pageData.teams;

  populateTeamFilter();

  applyCompetitorFilters();

  renderCompetitors();
}

/** Display filtered competitors and their available lifecycle actions. */
function renderCompetitors() {
  const container = document.getElementById('competitors');

  let markup = `

<table>

<thead>

<tr>

<th>Name</th>


<th>Gender</th>

<th>Competition</th>

<th>Team</th>

<th>Status</th>

<th></th>

</tr>

</thead>

<tbody>

`;

  ApplicationState.filteredCompetitors.forEach((person) => {
    const team = ApplicationState.teams.find(
      (team) => team.ID === person.TeamID,
    );

    const isActive = isCompetitorActive(person);

    const lifecycleButton = isActive
      ? `

<button data-competitor-identifier="${EventView.escapeHtml(person.ID)}" onclick="deactivateCompetitor(this.dataset.competitorIdentifier)">

Deactivate

</button>

`
      : `

<button data-competitor-identifier="${EventView.escapeHtml(person.ID)}" onclick="restoreCompetitor(this.dataset.competitorIdentifier)">

Restore

</button>

`;

    markup += `

<tr>

<td>${EventView.escapeHtml(person.Name)}</td>


<td>${EventView.escapeHtml(person.Gender)}</td>

<td>${EventView.escapeHtml(person.CompetitionGender ?? '')}</td>

<td>${
      team
        ? EventView.renderTeamLabel(team)
        : EventView.escapeHtml(person.TeamID)
    }</td>

<td>

<span class="badge ${isActive ? 'badge-active' : 'badge-inactive'}">

${isActive ? 'Active' : 'Inactive'}

</span>

</td>


<td>

<button data-competitor-identifier="${EventView.escapeHtml(person.ID)}" onclick="editCompetitor(this.dataset.competitorIdentifier)">

✏️ Edit

</button>

${lifecycleButton}

</td>


</tr>

`;
  });

  markup += `

</tbody>

</table>

`;

  container.innerHTML = markup;

  protectHistoricalSportsDay();
}

/**
 * Competitor modal
 */
function registerCompetitorEvents() {
  document
    .getElementById('btn-add-competitor')
    .addEventListener('click', () => openCompetitorModal());

  document
    .getElementById('btn-cancel-competitor')
    .addEventListener('click', closeCompetitorModal);

  document
    .getElementById('btn-save-competitor')
    .addEventListener('click', saveCompetitor);

  document
    .getElementById('competitor-gender')
    .addEventListener('change', synchroniseCompetitionGender);

  document
    .getElementById('search-competitors')
    .addEventListener('input', filterCompetitors);

  document
    .getElementById('competitor-team-filter')
    .addEventListener('change', filterCompetitors);

  document
    .getElementById('competitor-status')
    .addEventListener('change', filterCompetitors);
}

/** Match competition gender when the selected gender has a direct match. */
function synchroniseCompetitionGender() {
  const gender = document.getElementById('competitor-gender').value;
  const competitionGender = document.getElementById('competition-gender');

  competitionGender.value = FormBehaviour.getCompetitionGender(
    gender,
    competitionGender.value,
  );
}

/** Populate the competitor form for a new or existing participant. */
function openCompetitorModal(person = null) {
  clearCompetitorMessage();

  document.getElementById('competitor-modal').classList.remove('hidden');

  populateTeamDropdown();

  if (person) {
    document.getElementById('modal-title').innerText = 'Edit Competitor';

    document.getElementById('competitor-id').value = person.ID;

    document.getElementById('competitor-name').value = person.Name;

    document.getElementById('competitor-gender').value = person.Gender;

    document.getElementById('competition-gender').value =
      person.CompetitionGender;

    document.getElementById('competitor-team').value = person.TeamID;

    document.getElementById('competitor-active').checked =
      isCompetitorActive(person);
  } else {
    document.getElementById('modal-title').innerText = 'Add Competitor';

    document.getElementById('competitor-id').value = '';

    document.getElementById('competitor-name').value = '';

    document.getElementById('competitor-gender').value = 'Male';

    document.getElementById('competition-gender').value = 'Male';

    document.getElementById('competitor-team').value =
      FormBehaviour.getPreferredTeamIdentifier(
        ApplicationState.teams,
        ApplicationState.lastCreatedCompetitorTeamIdentifier,
      );

    document.getElementById('competitor-active').checked = true;
  }
}

/** Hide the competitor editor after completion or cancellation. */
function closeCompetitorModal() {
  document.getElementById('competitor-modal').classList.add('hidden');
}

/** Fill the competitor editor’s team choices from loaded teams. */
function populateTeamDropdown() {
  const select = document.getElementById('competitor-team');

  select.innerHTML = '';

  ApplicationState.teams.forEach((team) => {
    const option = document.createElement('option');

    option.value = team.ID;

    option.textContent = team.Name;

    select.appendChild(option);
  });
}

/** Refresh team filtering choices while retaining a valid selection. */
function populateTeamFilter() {
  const select = document.getElementById('competitor-team-filter');

  const selectedTeamIdentifier = select.value;

  select.innerHTML = '';

  const allTeamsOption = document.createElement('option');

  allTeamsOption.value = '';

  allTeamsOption.textContent = 'All Teams';

  select.appendChild(allTeamsOption);

  ApplicationState.teams.forEach((team) => {
    const option = document.createElement('option');

    option.value = team.ID;

    option.textContent = team.Name;

    select.appendChild(option);
  });

  select.value = ApplicationState.teams.some(
    (team) => team.ID === selectedTeamIdentifier,
  )
    ? selectedTeamIdentifier
    : '';
}

/** Validate and save the competitor form, then refresh the list. */
async function saveCompetitor() {
  const saveButton = document.getElementById('btn-save-competitor');

  const competitor = getCompetitorFormData();

  try {
    saveButton.disabled = true;

    validateCompetitor(competitor);

    if (competitor.ID) {
      await ApplicationInterface.updateCompetitor(competitor);

      showCompetitorMessage('Competitor updated.');
    } else {
      await ApplicationInterface.createCompetitor(competitor);

      ApplicationState.lastCreatedCompetitorTeamIdentifier = competitor.TeamID;

      showCompetitorMessage('Competitor created.');
    }

    closeCompetitorModal();

    await loadCompetitors();
  } catch (error) {
    showCompetitorMessage(error.message, true);
  } finally {
    saveButton.disabled = false;
  }
}

/** Read and normalize the editable competitor form fields. */
function getCompetitorFormData() {
  return {
    ID: document.getElementById('competitor-id').value,

    Name: document.getElementById('competitor-name').value.trim(),

    Gender: document.getElementById('competitor-gender').value,

    CompetitionGender: document.getElementById('competition-gender').value,

    TeamID: document.getElementById('competitor-team').value,

    Active: document.getElementById('competitor-active').checked,
  };
}

/** Reject missing or invalid participant fields before saving. */
function validateCompetitor(competitor) {
  if (!competitor.Name) {
    throw new Error('Please enter a competitor name.');
  }

  if (!competitor.TeamID) {
    throw new Error('Please choose a team.');
  }

  if (!competitor.CompetitionGender) {
    throw new Error('Please choose a competition gender.');
  }

  if (typeof competitor.Active !== 'boolean') {
    throw new Error('Please choose whether the competitor is active.');
  }
}

/** Display escaped success or error feedback for competitor actions. */
function showCompetitorMessage(message, isError = false) {
  const container = document.getElementById('competitor-message');

  container.textContent = message;

  container.classList.remove('hidden');

  container.classList.toggle('error', isError);
}

/** Remove feedback left by the previous competitor action. */
function clearCompetitorMessage() {
  const container = document.getElementById('competitor-message');

  container.textContent = '';

  container.classList.add('hidden');

  container.classList.remove('error');
}

/**
 * Called by edit buttons
 */
function editCompetitor(identifier) {
  const person = ApplicationState.competitors.find(
    (competitor) => competitor.ID === identifier,
  );

  if (person) {
    openCompetitorModal(person);
  }
}

/** Mark a competitor inactive while retaining their historical records. */
async function deactivateCompetitor(identifier) {
  await updateCompetitorStatus(identifier, false, 'Competitor deactivated.');
}

/** Make an existing inactive competitor available for future events. */
async function restoreCompetitor(identifier) {
  await updateCompetitorStatus(identifier, true, 'Competitor restored.');
}

/** Share the save and feedback workflow for activation changes. */
async function updateCompetitorStatus(identifier, active, message) {
  try {
    await ApplicationInterface.updateCompetitor({
      ID: identifier,

      Active: active,
    });

    showCompetitorMessage(message);

    await loadCompetitors();
  } catch (error) {
    showCompetitorMessage(error.message, true);
  }
}

/**
 * Search
 */
function filterCompetitors() {
  applyCompetitorFilters();

  renderCompetitors();
}

/** Combine the search, team and active-status filters. */
function applyCompetitorFilters() {
  const search = document
    .getElementById('search-competitors')
    .value.toLowerCase();

  const selectedTeamIdentifier = document.getElementById(
    'competitor-team-filter',
  ).value;

  const status = document.getElementById('competitor-status').value;

  ApplicationState.filteredCompetitors = ApplicationState.competitors.filter(
    (person) => {
      const matchesSearch = String(person.Name ?? '')
        .toLowerCase()
        .includes(search);

      const matchesTeam =
        !selectedTeamIdentifier || person.TeamID === selectedTeamIdentifier;

      const matchesStatus =
        status === 'all' ||
        (status === 'active' && isCompetitorActive(person)) ||
        (status === 'inactive' && !isCompetitorActive(person));

      return matchesSearch && matchesTeam && matchesStatus;
    },
  );
}

/** Interpret current Active values with the legacy Present fallback. */
function isCompetitorActive(person) {
  if (
    Object.prototype.hasOwnProperty.call(person, 'Active') &&
    person.Active !== '' &&
    person.Active !== null &&
    person.Active !== undefined
  ) {
    return person.Active === true || person.Active === 'TRUE';
  }

  return person.Present === true || person.Present === 'TRUE';
}
