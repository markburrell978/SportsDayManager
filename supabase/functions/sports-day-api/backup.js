import { loadRepository, TABLE_MAPPINGS } from './repository.js';
import { getSportsDays } from './sports_days.js';

/**
 * Collect every Sports Day's records as Sheet-shaped tables for a spreadsheet
 * backup. Each row is prefixed with the name of the Sports Day it belongs to.
 */
export async function getBackupData(transaction, now = () => new Date()) {
  const sportsDays = await getSportsDays(transaction);
  const tables = Object.fromEntries(
    Object.keys(TABLE_MAPPINGS).map((tableName) => [tableName, []]),
  );
  for (const sportsDay of sportsDays) {
    const { rows } = await loadRepository(transaction, sportsDay.ID);
    for (const [tableName, records] of Object.entries(rows)) {
      for (const record of records) {
        tables[tableName].push({ SportsDay: sportsDay.Name, ...record });
      }
    }
  }
  return {
    exportedAt: now().toISOString(),
    sportsDays,
    columns: Object.fromEntries(
      Object.entries(TABLE_MAPPINGS).map(([tableName, mapping]) => [
        tableName,
        ['SportsDay', ...Object.keys(mapping.fields)],
      ]),
    ),
    tables,
  };
}
