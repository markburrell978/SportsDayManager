import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getBackupData } from '../functions/sports-day-api/backup.js';
import { TABLE_MAPPINGS } from '../functions/sports-day-api/repository.js';

/** Build a fake transaction holding two Sports Days with one team each. */
function createTransaction() {
  const teamsBySportsDay = {
    OLD: [{ id: 'TEAM_A', name: 'Alpha', colour: '#ff0000', is_active: true }],
    NEW: [{ id: 'TEAM_B', name: 'Beta <b>', colour: null, is_active: false }],
  };
  const transaction = async () => [
    { id: 'NEW', name: 'SportsDay2027', is_active: true },
    { id: 'OLD', name: 'SportsDay2026', is_active: false },
  ];
  transaction.unsafe = async (query, [sportsDayIdentifier]) => {
    assert.match(query, /where sports_day_id = \$1/);
    return teamsBySportsDay[sportsDayIdentifier].map((record) => ({
      table_name: 'Teams',
      record,
    }));
  };
  return transaction;
}

test('backup includes every Sports Day with its name on each row', async () => {
  const backup = await getBackupData(
    createTransaction(),
    () => new Date('2026-12-02T09:00:00Z'),
  );

  assert.equal(backup.exportedAt, '2026-12-02T09:00:00.000Z');
  assert.deepEqual(
    backup.sportsDays.map((sportsDay) => sportsDay.Name),
    ['SportsDay2027', 'SportsDay2026'],
  );
  assert.deepEqual(backup.tables.Teams, [
    {
      SportsDay: 'SportsDay2027',
      ID: 'TEAM_B',
      Name: 'Beta <b>',
      Colour: '',
      Active: false,
    },
    {
      SportsDay: 'SportsDay2026',
      ID: 'TEAM_A',
      Name: 'Alpha',
      Colour: '#ff0000',
      Active: true,
    },
  ]);
});

test('backup lists every table and its columns even when empty', async () => {
  const backup = await getBackupData(createTransaction());

  assert.deepEqual(Object.keys(backup.tables), Object.keys(TABLE_MAPPINGS));
  assert.deepEqual(backup.tables.Results, []);
  assert.deepEqual(backup.columns.Teams, [
    'SportsDay',
    'ID',
    'Name',
    'Colour',
    'Active',
  ]);
});
