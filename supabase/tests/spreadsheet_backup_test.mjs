import assert from 'node:assert/strict';
import { test } from 'node:test';
import virtualMachine from 'node:vm';
import { crc32 } from 'node:zlib';
import { readWebScripts } from './web_scripts.mjs';

/** Load the workbook writer and backup controller without a browser. */
async function loadBackupScripts(document = {}) {
  const context = virtualMachine.createContext({
    TextEncoder,
    TextDecoder,
    Uint8Array,
    DataView,
    document,
  });
  context.window = context;
  virtualMachine.runInContext(
    await readWebScripts(['spreadsheet', 'app-backup']),
    context,
  );
  return context;
}

/** Read the stored (uncompressed) entries of a zip archive. */
function readZipEntries(archive) {
  const view = new DataView(
    archive.buffer,
    archive.byteOffset,
    archive.byteLength,
  );
  const endOffset = archive.length - 22;
  assert.equal(view.getUint32(endOffset, true), 0x06054b50);
  const entryCount = view.getUint16(endOffset + 10, true);
  let offset = view.getUint32(endOffset + 16, true);
  const entries = new Map();
  for (let entryIndex = 0; entryIndex < entryCount; entryIndex++) {
    assert.equal(view.getUint32(offset, true), 0x02014b50);
    const checksum = view.getUint32(offset + 16, true);
    const size = view.getUint32(offset + 24, true);
    const nameLength = view.getUint16(offset + 28, true);
    const localOffset = view.getUint32(offset + 42, true);
    const name = new TextDecoder().decode(
      archive.subarray(offset + 46, offset + 46 + nameLength),
    );
    assert.equal(view.getUint32(localOffset, true), 0x04034b50);
    const dataStart = localOffset + 30 + view.getUint16(localOffset + 26, true);
    const data = archive.subarray(dataStart, dataStart + size);
    assert.equal(crc32(data), checksum, `${name} checksum`);
    entries.set(name, new TextDecoder().decode(data));
    offset += 46 + nameLength;
  }
  return entries;
}

test('the checksum matches the zip standard', async () => {
  const { SpreadsheetWriter } = await loadBackupScripts();
  const bytes = new TextEncoder().encode('Sports Day');
  assert.equal(SpreadsheetWriter.crc32(bytes), crc32(bytes));
});

test('workbooks are valid zip packages with escaped, typed cells', async () => {
  const { SpreadsheetWriter } = await loadBackupScripts();
  const archive = SpreadsheetWriter.createWorkbook([
    {
      name: 'Teams',
      rows: [
        ['Name', 'Points', 'Active', 'Note'],
        ['<Alpha & "Co">', 12, true, ''],
        ['=HYPERLINK("x")', -3, false, null],
      ],
    },
    { name: 'Bad/Name:[1]', rows: [['Only header']] },
  ]);
  const entries = readZipEntries(archive);

  assert.deepEqual(
    [...entries.keys()],
    [
      '[Content_Types].xml',
      '_rels/.rels',
      'xl/workbook.xml',
      'xl/_rels/workbook.xml.rels',
      'xl/styles.xml',
      'xl/worksheets/sheet1.xml',
      'xl/worksheets/sheet2.xml',
    ],
  );
  assert.match(entries.get('xl/workbook.xml'), /<sheet name="Teams"/);
  assert.match(entries.get('xl/workbook.xml'), /<sheet name="Bad Name {2}1"/);
  const sheet = entries.get('xl/worksheets/sheet1.xml');
  assert.match(sheet, /<c r="A1" s="1" t="inlineStr">/);
  assert.match(sheet, /&lt;Alpha &amp; &quot;Co&quot;&gt;/);
  assert.match(sheet, /<c r="B2"><v>12<\/v><\/c>/);
  assert.match(sheet, /<c r="C2" t="b"><v>1<\/v><\/c>/);
  assert.match(sheet, /<c r="C3" t="b"><v>0<\/v><\/c>/);
  assert.doesNotMatch(sheet, /r="D2"|r="D3"/);
  // Text that looks like a formula stays text.
  assert.doesNotMatch(sheet, /<f>/);
  assert.match(sheet, /=HYPERLINK\(&quot;x&quot;\)/);
});

test('backup sheets list Sports Days first and keep table column order', async () => {
  const context = await loadBackupScripts();
  const sheets = virtualMachine.runInContext(
    `buildBackupSheets(${JSON.stringify({
      exportedAt: '2026-12-02T09:00:00.000Z',
      sportsDays: [{ ID: 'NEW', Name: 'SportsDay2027', Active: true }],
      columns: { Teams: ['SportsDay', 'ID', 'Name'] },
      tables: {
        Teams: [{ Name: 'Alpha', ID: 'TEAM_A', SportsDay: 'SportsDay2027' }],
      },
    })})`,
    context,
  );

  assert.deepEqual(JSON.parse(JSON.stringify(sheets)), [
    {
      name: 'SportsDays',
      rows: [
        ['Name', 'Current', 'ExportedAt'],
        ['SportsDay2027', true, '2026-12-02T09:00:00.000Z'],
      ],
    },
    {
      name: 'Teams',
      rows: [
        ['SportsDay', 'ID', 'Name'],
        ['SportsDay2027', 'TEAM_A', 'Alpha'],
      ],
    },
  ]);
  assert.equal(
    virtualMachine.runInContext(
      "backupFileName('2026-12-02T09:00:00.000Z')",
      context,
    ),
    'sports-day-backup-2026-12-02.xlsx',
  );
});

test('a failed backup shows the error and re-enables the button', async () => {
  const controls = {
    'btn-download-backup': { disabled: false },
    'backup-message': {
      textContent: '',
      classList: {
        names: new Set(),
        add(name) {
          this.names.add(name);
        },
        remove(name) {
          this.names.delete(name);
        },
      },
    },
  };
  const context = await loadBackupScripts({
    getElementById: (identifier) => controls[identifier],
  });
  context.ApplicationInterface = {
    async getBackup() {
      throw new Error('Cannot reach the app.');
    },
  };

  await virtualMachine.runInContext('downloadSpreadsheetBackup()', context);

  assert.equal(controls['btn-download-backup'].disabled, false);
  assert.match(
    controls['backup-message'].textContent,
    /could not be created: Cannot reach the app/,
  );
  assert.equal(controls['backup-message'].classList.names.has('error'), true);
});
