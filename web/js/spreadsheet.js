/**
 * ==========================================================
 * Sports Day Manager
 *
 * File: spreadsheet.js
 *
 * Minimal .xlsx writer for the spreadsheet backup. Produces an uncompressed
 * Office Open XML workbook that Excel, Numbers and Google Sheets can open,
 * without any external library.
 * ==========================================================
 */

'use strict';

window.SpreadsheetWriter = (() => {
  const textEncoder = new TextEncoder();

  const crcTable = Array.from({ length: 256 }, (unused, tableIndex) => {
    let value = tableIndex;
    for (let bit = 0; bit < 8; bit++) {
      value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
    }
    return value >>> 0;
  });

  /** Calculate the CRC-32 checksum that every zip entry records. */
  function crc32(bytes) {
    let checksum = 0xffffffff;
    for (const byte of bytes) {
      checksum = crcTable[(checksum ^ byte) & 0xff] ^ (checksum >>> 8);
    }
    return (checksum ^ 0xffffffff) >>> 0;
  }

  /** Escape text for XML and drop control characters XML cannot hold. */
  function escapeXml(value) {
    return (
      String(value)
        // eslint-disable-next-line no-control-regex
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, '')
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
    );
  }

  /** Convert a zero-based column number into spreadsheet letters (A, B, ... AA). */
  function columnLetters(columnIndex) {
    let letters = '';
    for (let remaining = columnIndex + 1; remaining > 0;) {
      const offset = (remaining - 1) % 26;
      letters = String.fromCharCode(65 + offset) + letters;
      remaining = Math.floor((remaining - 1) / 26);
    }
    return letters;
  }

  /** Render one cell; strings are inline text so they are never formulas. */
  function cellXml(value, reference, styleIndex) {
    const style = styleIndex ? ` s="${styleIndex}"` : '';
    if (value === null || value === undefined || value === '') {
      return '';
    }
    if (typeof value === 'number' && Number.isFinite(value)) {
      return `<c r="${reference}"${style}><v>${value}</v></c>`;
    }
    if (typeof value === 'boolean') {
      return `<c r="${reference}"${style} t="b"><v>${value ? 1 : 0}</v></c>`;
    }
    return (
      `<c r="${reference}"${style} t="inlineStr"><is>` +
      `<t xml:space="preserve">${escapeXml(value)}</t></is></c>`
    );
  }

  /** Render a worksheet whose first row is a bold, frozen header. */
  function worksheetXml(rows) {
    const rowsXml = rows
      .map((cells, rowIndex) => {
        const rowNumber = rowIndex + 1;
        const cellsXml = cells
          .map((value, columnIndex) =>
            cellXml(
              value,
              columnLetters(columnIndex) + rowNumber,
              rowIndex === 0 ? 1 : 0,
            ),
          )
          .join('');
        return `<row r="${rowNumber}">${cellsXml}</row>`;
      })
      .join('');
    return (
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<sheetViews><sheetView workbookViewId="0">' +
      '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>' +
      '</sheetView></sheetViews>' +
      `<sheetData>${rowsXml}</sheetData></worksheet>`
    );
  }

  /** Make sheet names valid and unique (31 characters, no []:*?/\). */
  function sheetNames(sheets) {
    const used = new Set();
    return sheets.map((sheet, sheetIndex) => {
      const base =
        String(sheet.name || '')
          .replace(/[[\]:*?/\\]/g, ' ')
          .trim()
          .slice(0, 31) || `Sheet${sheetIndex + 1}`;
      let name = base;
      for (let suffix = 2; used.has(name.toLowerCase()); suffix++) {
        name = `${base.slice(0, 28)} ${suffix}`;
      }
      used.add(name.toLowerCase());
      return name;
    });
  }

  /** Build the package parts that describe the workbook and its sheets. */
  function workbookFiles(sheets) {
    const names = sheetNames(sheets);
    const sheetOverrides = names
      .map(
        (unused, sheetIndex) =>
          `<Override PartName="/xl/worksheets/sheet${sheetIndex + 1}.xml" ` +
          'ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>',
      )
      .join('');
    const sheetEntries = names
      .map(
        (name, sheetIndex) =>
          `<sheet name="${escapeXml(name)}" sheetId="${sheetIndex + 1}" r:id="rId${sheetIndex + 1}"/>`,
      )
      .join('');
    const sheetRelationships = names
      .map(
        (unused, sheetIndex) =>
          `<Relationship Id="rId${sheetIndex + 1}" ` +
          'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" ' +
          `Target="worksheets/sheet${sheetIndex + 1}.xml"/>`,
      )
      .join('');
    const declaration =
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
    return [
      {
        name: '[Content_Types].xml',
        text:
          declaration +
          '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
          '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
          '<Default Extension="xml" ContentType="application/xml"/>' +
          '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
          '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
          sheetOverrides +
          '</Types>',
      },
      {
        name: '_rels/.rels',
        text:
          declaration +
          '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
          '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
          '</Relationships>',
      },
      {
        name: 'xl/workbook.xml',
        text:
          declaration +
          '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ' +
          'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
          `<sheets>${sheetEntries}</sheets></workbook>`,
      },
      {
        name: 'xl/_rels/workbook.xml.rels',
        text:
          declaration +
          '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
          sheetRelationships +
          `<Relationship Id="rId${names.length + 1}" ` +
          'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" ' +
          'Target="styles.xml"/></Relationships>',
      },
      {
        name: 'xl/styles.xml',
        text:
          declaration +
          '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
          '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font>' +
          '<font><b/><sz val="11"/><name val="Calibri"/></font></fonts>' +
          '<fills count="2"><fill><patternFill patternType="none"/></fill>' +
          '<fill><patternFill patternType="gray125"/></fill></fills>' +
          '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
          '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
          '<cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
          '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs>' +
          '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
          '</styleSheet>',
      },
      ...sheets.map((sheet, sheetIndex) => ({
        name: `xl/worksheets/sheet${sheetIndex + 1}.xml`,
        text: worksheetXml(sheet.rows),
      })),
    ];
  }

  /** Store files in an uncompressed zip archive, the container .xlsx uses. */
  function zipFiles(files) {
    const entries = files.map((file) => {
      const nameBytes = textEncoder.encode(file.name);
      const dataBytes = textEncoder.encode(file.text);
      return { nameBytes, dataBytes, checksum: crc32(dataBytes) };
    });
    const localSize = entries.reduce(
      (total, entry) =>
        total + 30 + entry.nameBytes.length + entry.dataBytes.length,
      0,
    );
    const centralSize = entries.reduce(
      (total, entry) => total + 46 + entry.nameBytes.length,
      0,
    );
    const archive = new Uint8Array(localSize + centralSize + 22);
    const view = new DataView(archive.buffer);
    const utf8Flag = 0x0800;
    const dosDate = 0x0021; // 1980-01-01; the archive needs no real timestamps.
    let offset = 0;
    const localOffsets = [];

    for (const entry of entries) {
      localOffsets.push(offset);
      view.setUint32(offset, 0x04034b50, true);
      view.setUint16(offset + 4, 20, true);
      view.setUint16(offset + 6, utf8Flag, true);
      view.setUint16(offset + 8, 0, true);
      view.setUint16(offset + 10, 0, true);
      view.setUint16(offset + 12, dosDate, true);
      view.setUint32(offset + 14, entry.checksum, true);
      view.setUint32(offset + 18, entry.dataBytes.length, true);
      view.setUint32(offset + 22, entry.dataBytes.length, true);
      view.setUint16(offset + 26, entry.nameBytes.length, true);
      view.setUint16(offset + 28, 0, true);
      archive.set(entry.nameBytes, offset + 30);
      archive.set(entry.dataBytes, offset + 30 + entry.nameBytes.length);
      offset += 30 + entry.nameBytes.length + entry.dataBytes.length;
    }

    const centralOffset = offset;
    entries.forEach((entry, entryIndex) => {
      view.setUint32(offset, 0x02014b50, true);
      view.setUint16(offset + 4, 20, true);
      view.setUint16(offset + 6, 20, true);
      view.setUint16(offset + 8, utf8Flag, true);
      view.setUint16(offset + 10, 0, true);
      view.setUint16(offset + 12, 0, true);
      view.setUint16(offset + 14, dosDate, true);
      view.setUint32(offset + 16, entry.checksum, true);
      view.setUint32(offset + 20, entry.dataBytes.length, true);
      view.setUint32(offset + 24, entry.dataBytes.length, true);
      view.setUint16(offset + 28, entry.nameBytes.length, true);
      view.setUint16(offset + 30, 0, true);
      view.setUint16(offset + 32, 0, true);
      view.setUint16(offset + 34, 0, true);
      view.setUint16(offset + 36, 0, true);
      view.setUint32(offset + 38, 0, true);
      view.setUint32(offset + 42, localOffsets[entryIndex], true);
      archive.set(entry.nameBytes, offset + 46);
      offset += 46 + entry.nameBytes.length;
    });

    view.setUint32(offset, 0x06054b50, true);
    view.setUint16(offset + 4, 0, true);
    view.setUint16(offset + 6, 0, true);
    view.setUint16(offset + 8, entries.length, true);
    view.setUint16(offset + 10, entries.length, true);
    view.setUint32(offset + 12, centralSize, true);
    view.setUint32(offset + 16, centralOffset, true);
    view.setUint16(offset + 20, 0, true);
    return archive;
  }

  return {
    /**
     * Create .xlsx bytes from sheets shaped as
     * `[{ name, rows: [[header, ...], [value, ...], ...] }]`.
     */
    createWorkbook(sheets) {
      return zipFiles(workbookFiles(sheets));
    },
    crc32,
  };
})();
