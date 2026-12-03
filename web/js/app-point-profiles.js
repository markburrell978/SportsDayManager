/**
 * ==========================================================
 * Sports Day Manager
 *
 * File: app-point-profiles.js
 *
 * Point profile editing in Settings.
 * ==========================================================
 */

'use strict';

/** Load editable profiles and report backend failures in the settings tab. */
async function loadPointProfiles() {
  try {
    ApplicationState.pointProfiles =
      await ApplicationInterface.getPointProfiles();

    renderPointProfiles();
  } catch (error) {
    const container = document.getElementById('point-profile-manager');

    container.innerHTML = `
<p class="error">
    ${EventView.escapeHtml(error.message)}
</p>`;
  }
}

/** Display profiles and the editor using escaped record values. */
function renderPointProfiles() {
  const container = document.getElementById('point-profile-manager');

  const editingProfile =
    ApplicationState.pointProfiles.find(
      (profile) =>
        profile.ID === ApplicationState.editingPointProfileIdentifier,
    ) || null;

  let markup = `
<div class="point-profile-toolbar">
<button onclick="startNewPointProfile()">
    Add Point Profile
</button>
</div>`;

  if (ApplicationState.pointProfileMessage) {
    markup += `
<p class="${ApplicationState.pointProfileMessageIsError ? 'error' : 'success'}">
    ${EventView.escapeHtml(ApplicationState.pointProfileMessage)}
</p>`;
  }

  markup += `
<div class="table-scroll">
<table>
<thead>
<tr>
<th>ID</th>
<th>Name</th>
<th>First</th>
<th>Second</th>
<th>Third</th>
<th>Fourth</th>
<th></th>
</tr>
</thead>
<tbody>`;

  ApplicationState.pointProfiles.forEach((profile) => {
    markup += `
<tr>
<td>${EventView.escapeHtml(profile.ID)}</td>
<td>${EventView.escapeHtml(profile.Name)}</td>
<td>${EventView.escapeHtml(profile.First)}</td>
<td>${EventView.escapeHtml(profile.Second)}</td>
<td>${EventView.escapeHtml(profile.Third)}</td>
<td>${EventView.escapeHtml(profile.Fourth)}</td>
<td>
<button data-profile-identifier="${EventView.escapeHtml(profile.ID)}" onclick="editPointProfile(this.dataset.profileIdentifier)">
    Edit
</button>
</td>
</tr>`;
  });

  markup += `
</tbody>
</table>
</div>
<div class="point-profile-form">
<h3>${editingProfile ? 'Edit' : 'Add'} Point Profile</h3>
${
  editingProfile
    ? `<p><strong>Profile ID:</strong> ${EventView.escapeHtml(editingProfile.ID)}</p>`
    : '<p>The profile ID will be generated automatically.</p>'
}
<label>
    Name
    <input id="point-profile-name"
           type="text"
           value="${EventView.escapeHtml(editingProfile ? editingProfile.Name : '')}">
</label>
<div class="point-profile-points">
${[
  ['first', 'First', editingProfile?.First],
  ['second', 'Second', editingProfile?.Second],
  ['third', 'Third', editingProfile?.Third],
  ['fourth', 'Fourth', editingProfile?.Fourth],
]
  .map(
    (item) => `
<label>
    ${item[1]}
    <input id="point-profile-${item[0]}"
           type="number"
           step="1"
           value="${EventView.escapeHtml(item[2] ?? '')}">
</label>`,
  )
  .join('')}
</div>
<div class="point-profile-actions">
<button id="save-point-profile" onclick="savePointProfile()">
    Save Profile
</button>
${
  editingProfile
    ? `
<button onclick="startNewPointProfile()">
    Cancel
</button>`
    : ''
}
</div>
</div>`;

  container.innerHTML = markup;

  protectHistoricalSportsDay();
}

/** Clear the selected profile and display an empty creation form. */
function startNewPointProfile() {
  ApplicationState.editingPointProfileIdentifier = null;

  ApplicationState.pointProfileMessage = '';

  renderPointProfiles();
}

/** Select an existing profile for editing without changing its identifier. */
function editPointProfile(identifier) {
  ApplicationState.editingPointProfileIdentifier = identifier;

  ApplicationState.pointProfileMessage = '';

  renderPointProfiles();
}

/** Validate the form, save the profile and refresh cached profile data. */
async function savePointProfile() {
  const profile = {
    ID: ApplicationState.editingPointProfileIdentifier || '',
    Name: document.getElementById('point-profile-name').value.trim(),
    First: document.getElementById('point-profile-first').value,
    Second: document.getElementById('point-profile-second').value,
    Third: document.getElementById('point-profile-third').value,
    Fourth: document.getElementById('point-profile-fourth').value,
  };

  const saveButton = document.getElementById('save-point-profile');

  try {
    validatePointProfile(profile);

    saveButton.disabled = true;

    let savedProfile;

    if (ApplicationState.editingPointProfileIdentifier) {
      savedProfile = await ApplicationInterface.updatePointProfile(profile);

      ApplicationState.pointProfileMessage = 'Point profile updated.';
    } else {
      savedProfile = await ApplicationInterface.createPointProfile(profile);

      ApplicationState.pointProfileMessage = 'Point profile created.';
    }

    ApplicationState.pointProfileMessageIsError = false;

    ApplicationState.editingPointProfileIdentifier = savedProfile.ID;

    delete ApplicationState.pointProfilesByIdentifier[savedProfile.ID];

    ApplicationState.pointProfiles =
      await ApplicationInterface.getPointProfiles();
  } catch (error) {
    ApplicationState.pointProfileMessage = error.message;

    ApplicationState.pointProfileMessageIsError = true;
  } finally {
    renderPointProfiles();
  }
}

/** Require a name and four integer points values. */
function validatePointProfile(profile) {
  if (!profile.Name) {
    throw new Error('Point profile name is required.');
  }

  [
    [profile.First, 'First-place'],
    [profile.Second, 'Second-place'],
    [profile.Third, 'Third-place'],
    [profile.Fourth, 'Fourth-place'],
  ].forEach((item) => {
    if (item[0] === '' || !Number.isInteger(Number(item[0]))) {
      throw new Error(`${item[1]} points must be an integer.`);
    }
  });
}
