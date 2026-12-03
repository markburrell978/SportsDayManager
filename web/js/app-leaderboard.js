/**
 * ==========================================================
 * Sports Day Manager
 *
 * File: app-leaderboard.js
 *
 * Leaderboard tab.
 * ==========================================================
 */

'use strict';

/**
 * Leaderboard
 */
async function loadLeaderboard() {
  const refreshButton = document.getElementById('btn-refresh-leaderboard');

  ApplicationState.leaderboardLoading = true;

  ApplicationState.leaderboardError = '';

  if (refreshButton) {
    refreshButton.disabled = true;
  }

  renderLeaderboard();

  try {
    const pageData = await ApplicationInterface.getLeaderboardPage();
    ApplicationState.leaderboard = pageData.leaderboard;
    ApplicationState.confirmationStatus = pageData.confirmationStatus;
    ApplicationState.confirmationError = '';
    renderConfirmationNotices();
  } catch (error) {
    ApplicationState.leaderboardError = error.message;
  } finally {
    ApplicationState.leaderboardLoading = false;

    if (refreshButton) {
      refreshButton.disabled = false;
    }

    renderLeaderboard();
  }
}

/** Display confirmed team totals with loading and error states. */
function renderLeaderboard() {
  const container = document.getElementById('leaderboard');

  if (ApplicationState.leaderboardLoading) {
    container.innerHTML = `
<p class="loading">Loading leaderboard...</p>`;

    return;
  }

  if (ApplicationState.leaderboardError) {
    container.innerHTML = `
<p class="error">
    Leaderboard could not be loaded: ${EventView.escapeHtml(ApplicationState.leaderboardError)}
</p>`;

    return;
  }

  if (!ApplicationState.leaderboard.length) {
    container.innerHTML = `
<p class="loading">
    No active teams are available.
</p>`;

    return;
  }

  let markup = `

<table>

<thead>

<tr>

<th>Position</th>

<th>Team</th>

<th>Points</th>

</tr>

</thead>

<tbody>

`;

  ApplicationState.leaderboard.forEach((team) => {
    const teamColour = normaliseTeamColour(team.TeamColour);

    markup += `

<tr>

<td>${EventView.escapeHtml(team.Position)}</td>

<td>
    ${EventView.renderTeamLabel({ Name: team.TeamName, Colour: teamColour })}
</td>

<td>${EventView.escapeHtml(team.Points)}</td>

</tr>

`;
  });

  markup += `

</tbody>

</table>

`;

  container.innerHTML = markup;
}

/** Allow only hexadecimal team colours in inline styles. */
function normaliseTeamColour(colour) {
  const value = String(colour || '').trim();

  return /^#[0-9a-fA-F]{6}$/.test(value) ? value : '#777777';
}
