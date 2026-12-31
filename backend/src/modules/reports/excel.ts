import type { ExportColumn, ExportSheetSpec, ReportExportDocument } from './types';

// ---------------------------------------------------------------------------
// Zero-Dependency Cloudflare-Workers-Native ECMA-376 OpenXML (.xlsx) Generator
// ---------------------------------------------------------------------------
// Produces valid, multi-sheet `.xlsx` workbooks reopenable by Microsoft Excel,
// LibreOffice Calc, Google Sheets, and Python `openpyxl`.
//
// Features:
// - Multiple sheets: Summary, Detailed Records, Applied Filters + extra breakdowns
// - Styled headers (bold white text on #146B55 fill), borders, column widths
// - Auto-filter & frozen top header row on data sheets
// - True numeric cell values (currency paise converted cleanly to numeric INR
//   at exact 2-decimal precision, percentages as numeric 0..1 ratio with 0.00%)
// - Strict spreadsheet formula-injection protection: user-controlled strings
//   starting with `=`, `+`, `-`, `@`, `\t`, or `\r` are prefixed safely with `'`
//   and always stored as inline strings (`t="inlineStr"`), never formulas.
// ---------------------------------------------------------------------------

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(data: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i += 1) {
    c = CRC_TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function buildZip(files: Array<{ name: string; content: string }>): Uint8Array {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const file of files) {
    const nameBytes = encoder.encode(file.name);
    const dataBytes = encoder.encode(file.content);
    const crc = crc32(dataBytes);
    const size = dataBytes.length;

    // Local file header (30 bytes + name)
    const lh = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(lh.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true); // version needed
    lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    lv.setUint16(8, 0, true); // STORE (no compression needed)
    lv.setUint16(10, 0, true); // mod time
    lv.setUint16(12, 0x5421, true); // fixed mod date
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    lh.set(nameBytes, 30);

    localParts.push(lh, dataBytes);

    // Central directory header (46 bytes + name)
    const cd = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(cd.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x5421, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    cd.set(nameBytes, 46);

    centralParts.push(cd);
    offset += lh.length + dataBytes.length;
  }

  let centralSize = 0;
  for (const part of centralParts) centralSize += part.length;

  // End of central directory record (22 bytes)
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalLen = offset + centralSize + eocd.length;
  const result = new Uint8Array(totalLen);
  let pos = 0;
  for (const p of localParts) {
    result.set(p, pos);
    pos += p.length;
  }
  for (const p of centralParts) {
    result.set(p, pos);
    pos += p.length;
  }
  result.set(eocd, pos);
  return result;
}

function xmlEscape(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '');
}

/** Prevents spreadsheet formula injection (CSV/XLSX injection) on text cells. */
function neutralizeFormula(value: string): string {
  if (/^[=+\-@\t\r]/.test(value)) return `'${value}`;
  return value;
}

function colLetter(indexZeroBased: number): string {
  let n = indexZeroBased + 1;
  let letters = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    letters = String.fromCharCode(65 + rem) + letters;
    n = Math.floor((n - 1) / 26);
  }
  return letters;
}

function sanitizeSheetName(name: string): string {
  const cleaned = name.replace(/[\\/?*[\]:]/g, ' ').trim();
  return (cleaned || 'Sheet').slice(0, 31);
}

// Style indices matching styles.xml below:
// 0 = normal text, 1 = header (white bold on #146B55), 2 = bold totals,
// 3 = currency (₹#,##0.00), 4 = currency bold, 5 = percent (0.00%), 6 = integer (#,##0)
function renderCell(
  ref: string,
  value: unknown,
  kind: ExportColumn['kind'] | undefined,
  isTotals: boolean,
): string {
  if (value === null || value === undefined || value === '') {
    return `<c r="${ref}" s="${isTotals ? 2 : 0}"/>`;
  }

  if (typeof value === 'number' && Number.isFinite(value)) {
    if (kind === 'currency_paise') {
      const inr = (value / 100).toFixed(2);
      return `<c r="${ref}" s="${isTotals ? 4 : 3}"><v>${inr}</v></c>`;
    }
    if (kind === 'percent') {
      const ratio = (value / 100).toFixed(6);
      return `<c r="${ref}" s="5"><v>${ratio}</v></c>`;
    }
    if (kind === 'integer') {
      return `<c r="${ref}" s="${isTotals ? 2 : 6}"><v>${Math.round(value)}</v></c>`;
    }
    return `<c r="${ref}" s="${isTotals ? 2 : 0}"><v>${value}</v></c>`;
  }

  const safeStr = xmlEscape(neutralizeFormula(String(value)));
  return `<c r="${ref}" t="inlineStr" s="${isTotals ? 2 : 0}"><is><t xml:space="preserve">${safeStr}</t></is></c>`;
}

function renderSheetXml(spec: ExportSheetSpec, enableFilterAndFreeze: boolean): string {
  const lastCol = colLetter(Math.max(0, spec.columns.length - 1));
  const colsXml = spec.columns
    .map(
      (col, idx) =>
        `<col min="${idx + 1}" max="${idx + 1}" width="${Math.max(12, col.width ?? 18)}" customWidth="1"/>`,
    )
    .join('');

  const headerCells = spec.columns
    .map((col, idx) => {
      const ref = `${colLetter(idx)}1`;
      return `<c r="${ref}" t="inlineStr" s="1"><is><t>${xmlEscape(col.header)}</t></is></c>`;
    })
    .join('');

  const rowXmls: string[] = [`<row r="1" ht="22" customHeight="1">${headerCells}</row>`];

  spec.rows.forEach((row, rIdx) => {
    const excelRow = rIdx + 2;
    const cells = spec.columns
      .map((col, cIdx) => renderCell(`${colLetter(cIdx)}${excelRow}`, row[col.key], col.kind, false))
      .join('');
    rowXmls.push(`<row r="${excelRow}">${cells}</row>`);
  });

  if (spec.totalsRow) {
    const totalsRowNum = spec.rows.length + 2;
    const cells = spec.columns
      .map((col, cIdx) =>
        renderCell(`${colLetter(cIdx)}${totalsRowNum}`, spec.totalsRow?.[col.key], col.kind, true),
      )
      .join('');
    rowXmls.push(`<row r="${totalsRowNum}">${cells}</row>`);
  }

  const sheetViews = enableFilterAndFreeze
    ? `<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>`
    : `<sheetViews><sheetView workbookViewId="0"/></sheetViews>`;

  const lastDataRow = Math.max(1, spec.rows.length + 1);
  const autoFilter = enableFilterAndFreeze
    ? `<autoFilter ref="A1:${lastCol}${lastDataRow}"/>`
    : '';

  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `${sheetViews}` +
    `<cols>${colsXml}</cols>` +
    `<sheetData>${rowXmls.join('')}</sheetData>` +
    `${autoFilter}` +
    `</worksheet>`
  );
}

const STYLES_XML =
  `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
  `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
  `<numFmts count="2">` +
  `<numFmt numFmtId="164" formatCode="&quot;₹&quot;#,##0.00"/>` +
  `<numFmt numFmtId="165" formatCode="#,##0"/>` +
  `</numFmts>` +
  `<fonts count="3">` +
  `<font><sz val="10"/><name val="Calibri"/></font>` +
  `<font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>` +
  `<font><b/><sz val="10"/><color rgb="FF17231F"/><name val="Calibri"/></font>` +
  `</fonts>` +
  `<fills count="4">` +
  `<fill><patternFill patternType="none"/></fill>` +
  `<fill><patternFill patternType="gray125"/></fill>` +
  `<fill><patternFill patternType="solid"><fgColor rgb="FF146B55"/></patternFill></fill>` +
  `<fill><patternFill patternType="solid"><fgColor rgb="FFE8F5EF"/></patternFill></fill>` +
  `</fills>` +
  `<borders count="2">` +
  `<border><left/><right/><top/><bottom/><diagonal/></border>` +
  `<border>` +
  `<left style="thin"><color rgb="FFDFE8E3"/></left>` +
  `<right style="thin"><color rgb="FFDFE8E3"/></right>` +
  `<top style="thin"><color rgb="FFDFE8E3"/></top>` +
  `<bottom style="thin"><color rgb="FFDFE8E3"/></bottom>` +
  `<diagonal/>` +
  `</border>` +
  `</borders>` +
  `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
  `<cellXfs count="7">` +
  `<xf numFmtId="0" fontId="0" fillId="0" borderId="1" applyBorder="1"/>` +
  `<xf numFmtId="0" fontId="1" fillId="2" borderId="1" applyFont="1" applyFill="1" applyBorder="1"/>` +
  `<xf numFmtId="0" fontId="2" fillId="3" borderId="1" applyFont="1" applyFill="1" applyBorder="1"/>` +
  `<xf numFmtId="164" fontId="0" fillId="0" borderId="1" applyNumberFormat="1" applyBorder="1"/>` +
  `<xf numFmtId="164" fontId="2" fillId="3" borderId="1" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/>` +
  `<xf numFmtId="10" fontId="0" fillId="0" borderId="1" applyNumberFormat="1" applyBorder="1"/>` +
  `<xf numFmtId="165" fontId="0" fillId="0" borderId="1" applyNumberFormat="1" applyBorder="1"/>` +
  `</cellXfs>` +
  `</styleSheet>`;

export function generateXlsxBuffer(doc: ReportExportDocument): Uint8Array {
  const summarySheet: ExportSheetSpec = {
    name: 'Summary',
    columns: [
      { key: 'metric', header: 'Metric', width: 32 },
      { key: 'value', header: 'Value', width: 26 },
    ],
    rows: [
      { metric: 'Institute', value: doc.instituteName },
      { metric: 'Report', value: doc.title },
      { metric: 'Period', value: doc.periodLabel },
      { metric: 'Generated At (UTC)', value: doc.generatedAt },
      ...doc.summary.map((s) => ({
        metric: s.label,
        value:
          s.value === null || s.value === undefined
            ? null
            : s.kind === 'currency_paise' && typeof s.value === 'number'
              ? Number((s.value / 100).toFixed(2))
              : s.kind === 'percent' && typeof s.value === 'number'
                ? `${s.value.toFixed(2)}%`
                : s.value,
      })),
    ],
  };

  const detailSheet: ExportSheetSpec = {
    name: 'Detailed Records',
    columns: doc.columns,
    rows: doc.rows,
    totalsRow: doc.totalsRow,
  };

  const filterSheet: ExportSheetSpec = {
    name: 'Applied Filters',
    columns: [
      { key: 'filter', header: 'Filter', width: 26 },
      { key: 'value', header: 'Value', width: 36 },
    ],
    rows: Object.entries(doc.filters)
      .filter(([, v]) => v !== undefined && v !== null && v !== '')
      .map(([k, v]) => ({ filter: k, value: String(v) })),
  };

  const allSheets: Array<{ spec: ExportSheetSpec; freeze: boolean }> = [
    { spec: summarySheet, freeze: false },
    { spec: detailSheet, freeze: true },
    { spec: filterSheet, freeze: false },
    ...(doc.extraSheets ?? []).map((spec) => ({ spec, freeze: true })),
  ];

  const files: Array<{ name: string; content: string }> = [
    {
      name: '[Content_Types].xml',
      content:
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
        `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
        `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
        `<Default Extension="xml" ContentType="application/xml"/>` +
        `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
        `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>` +
        allSheets
          .map(
            (_, idx) =>
              `<Override PartName="/xl/worksheets/sheet${idx + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
          )
          .join('') +
        `</Types>`,
    },
    {
      name: '_rels/.rels',
      content:
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
        `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
        `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>` +
        `</Relationships>`,
    },
    {
      name: 'xl/workbook.xml',
      content:
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
        `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
        `<sheets>` +
        allSheets
          .map(
            (s, idx) =>
              `<sheet name="${xmlEscape(sanitizeSheetName(s.spec.name))}" sheetId="${idx + 1}" r:id="rId${idx + 1}"/>`,
          )
          .join('') +
        `</sheets>` +
        `</workbook>`,
    },
    {
      name: 'xl/_rels/workbook.xml.rels',
      content:
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
        `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
        allSheets
          .map(
            (_, idx) =>
              `<Relationship Id="rId${idx + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${idx + 1}.xml"/>`,
          )
          .join('') +
        `<Relationship Id="rId${allSheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
        `</Relationships>`,
    },
    { name: 'xl/styles.xml', content: STYLES_XML },
    ...allSheets.map((s, idx) => ({
      name: `xl/worksheets/sheet${idx + 1}.xml`,
      content: renderSheetXml(s.spec, s.freeze),
    })),
  ];

  return buildZip(files);
}
