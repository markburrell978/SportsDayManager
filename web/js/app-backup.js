/**
 * ==========================================================
 * Sports Day Manager
 *
 * File: app-backup.js
 *
 * Settings: download every Sports Day as one spreadsheet backup.
 * ==========================================================
 */

'use strict';

/** Register the spreadsheet backup control in Settings. */
function registerBackupEvents() {
  document
    .getElementById('btn-download-backup')
    .addEventListener('click', downloadSpreadsheetBackup);
}

/** Download every Sports Day as one .xlsx file with a sheet per table. */
async function downloadSpreadsheetBackup() {
  const button = document.getElementById('btn-download-backup');
  const message = document.getElementById('backup-message');
  button.disabled = true;
  message.classList.remove('error');
  message.textContent = 'Preparing backup...';
  try {
    const backup = await ApplicationInterface.getBackup();
    const workbook = SpreadsheetWriter.createWorkbook(
      buildBackupSheets(backup),
    );
    saveBackupFile(workbook, backupFileName(backup.exportedAt));
    message.textContent = `Backup downloaded (${backup.sportsDays.length} Sports Day${
      backup.sportsDays.length === 1 ? '' : 's'
    }).`;
  } catch (error) {
    message.classList.add('error');
    message.textContent = `The backup could not be created: ${error.message}`;
  } finally {
    button.disabled = false;
  }
}

/** Arrange the backup as a Sports Days summary followed by one sheet per table. */
function buildBackupSheets(backup) {
  return [
    {
      name: 'SportsDays',
      rows: [
        ['Name', 'Current', 'ExportedAt'],
        ...backup.sportsDays.map((sportsDay) => [
          sportsDay.Name,
          sportsDay.Active === true,
          backup.exportedAt,
        ]),
      ],
    },
    ...Object.entries(backup.tables).map(([tableName, records]) => {
      const columns = backup.columns[tableName];
      return {
        name: tableName,
        rows: [
          columns,
          ...records.map((record) => columns.map((column) => record[column])),
        ],
      };
    }),
  ];
}

/** Name the file after the export date, for example sports-day-backup-2026-12-02.xlsx. */
function backupFileName(exportedAt) {
  const date = String(exportedAt || new Date().toISOString()).slice(0, 10);
  return `sports-day-backup-${date}.xlsx`;
}

/** Hand the workbook bytes to the browser as a file download. */
function saveBackupFile(workbook, fileName) {
  const file = new Blob([workbook], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const address = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = address;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(address), 1000);
}
