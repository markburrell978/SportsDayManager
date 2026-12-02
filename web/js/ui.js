/**
 * ==========================================================
 * Sports Day Manager
 *
 * File: ui.js
 *
 * Shared rendering helpers used by the organiser app and the Tournament view.
 * ==========================================================
 */

'use strict';

const EventView = {
  /**
   * Prevents HTML injection.
   *
   * @param {*} value
   * @returns {string}
   */
  escapeHtml(value) {
    return String(value ?? '')
      .replaceAll('&', '&amp;')

      .replaceAll('<', '&lt;')

      .replaceAll('>', '&gt;')

      .replaceAll('"', '&quot;')

      .replaceAll("'", '&#39;');
  },

  /** Render a team name with its validated colour marker. */
  renderTeamLabel(team) {
    if (!team) {
      return '<span class="history-unavailable">Unavailable</span>';
    }
    const name = team.Name || team.TeamName || team.ID || team.TeamID;
    const storedColour = team.Colour || team.TeamColour || '';
    const colour = /^#[0-9a-fA-F]{6}$/.test(storedColour)
      ? storedColour
      : '#777777';

    return `<span class="team-label">
            <span class="team-colour" style="background-color: ${colour}"></span>
            ${this.escapeHtml(name)}
        </span>`;
  },

  /** Resolve and render a team, retaining an identifier fallback. */
  renderTeamLabelByIdentifier(teams, teamIdentifier) {
    const team = teams.find((item) => item.ID === teamIdentifier);

    return team
      ? this.renderTeamLabel(team)
      : this.escapeHtml(teamIdentifier || '—');
  },

  /**
   * Returns a team display name.
   *
   * @param {Object[]} teams
   * @param {string} teamIdentifier
   * @returns {string}
   */
  getTeamName(teams, teamIdentifier) {
    const team = teams.find((item) => item.ID === teamIdentifier);

    return team ? team.Name : teamIdentifier;
  },

  /** Resolve a competitor name, falling back to the stored identifier. */
  getCompetitorName(competitors, competitorIdentifier) {
    const competitor = competitors.find(
      (item) => item.ID === competitorIdentifier,
    );

    return competitor ? competitor.Name : competitorIdentifier;
  },

  /** Display a placing with its appropriate ordinal suffix. */
  formatOrdinal(position) {
    return (
      {
        1: '1st',
        2: '2nd',
        3: '3rd',
        4: '4th',
      }[position] || position
    );
  },

  /**
   * Formats a boolean-like value.
   *
   * @param {*} value
   * @returns {string}
   */
  formatBoolean(value) {
    if (value === true || value === 'TRUE') {
      return 'Yes';
    }

    return 'No';
  },
};

window.EventView = EventView;
