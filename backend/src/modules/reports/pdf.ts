import type { ExportColumn, ReportExportDocument } from './types';

// ---------------------------------------------------------------------------
// Zero-Dependency Cloudflare-Workers-Native PDF 1.4 Generator
// ---------------------------------------------------------------------------
// Generates genuine, printable A4 PDF documents using standard Type 1 fonts
// (Helvetica / Helvetica-Bold) with vector tables, subtle green headers
// (#146B55), thin borders, multi-page pagination with repeated headers,
// summary KPI cards, totals rows, page numbers, and institute footer.
//
// Character handling: Standard PDF Type 1 Helvetica uses WinAnsiEncoding
// (ASCII + Latin-1). Currency is formatted as `Rs. X,XX,XXX.XX` (not U+20B9)
// and unsupported Unicode characters are safely transliterated / replaced so
// glyphs never silently corrupt.
// ---------------------------------------------------------------------------

const PRIMARY_RGB = '0.078 0.420 0.333'; // #146B55
const PRIMARY_SOFT_RGB = '0.945 0.976 0.961'; // #F1F9F5
const HEADER_BG_RGB = '0.910 0.961 0.937'; // #E8F5EF
const BORDER_RGB = '0.875 0.910 0.890'; // #DFE8E3
const TEXT_DARK_RGB = '0.090 0.137 0.122'; // #17231F
const TEXT_MUTED_RGB = '0.396 0.459 0.431'; // #65756E

function formatInrPlain(paise: number): string {
  const negative = paise < 0;
  const absPaise = Math.abs(Math.round(paise));
  const rupees = Math.floor(absPaise / 100);
  const rem = absPaise % 100;
  const rStr = String(rupees);
  // Indian digit grouping: last 3 digits, then pairs
  let grouped = rStr;
  if (rStr.length > 3) {
    const last3 = rStr.slice(-3);
    const rest = rStr.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
    grouped = `${rest},${last3}`;
  }
  const decimals = rem > 0 ? `.${String(rem).padStart(2, '0')}` : '';
  return `${negative ? '-' : ''}Rs. ${grouped}${decimals}`;
}

function sanitizePdfText(raw: unknown): string {
  if (raw === null || raw === undefined || raw === '') return '-';
  const str = String(raw)
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/₹/g, 'Rs. ')
    .replace(/[–—]/g, '-')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"');
  // Restrict to printable ASCII for guaranteed Type 1 Helvetica rendering
  let out = '';
  for (let i = 0; i < str.length; i += 1) {
    const code = str.charCodeAt(i);
    if (code >= 32 && code <= 126) out += str[i];
    else out += '?';
  }
  return out;
}

function pdfEscape(str: string): string {
  return str.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function formatCell(value: unknown, kind?: ExportColumn['kind']): string {
  if (value === null || value === undefined || value === '') return '-';
  if (kind === 'currency_paise' && typeof value === 'number') return formatInrPlain(value);
  if (kind === 'percent' && typeof value === 'number') return `${value.toFixed(2)}%`;
  if (kind === 'integer' && typeof value === 'number') return Math.round(value).toLocaleString('en-IN');
  return sanitizePdfText(value);
}

function truncateToWidth(text: string, maxWidthPts: number, fontSize: number): string {
  const approxCharWidth = fontSize * 0.52;
  const maxChars = Math.max(4, Math.floor((maxWidthPts - 8) / approxCharWidth));
  if (text.length <= maxChars) return text;
  return `${text.slice(0, maxChars - 3)}...`;
}

function textX(
  x: number,
  width: number,
  text: string,
  fontSize: number,
  align: ExportColumn['align'] = 'left',
): number {
  const estWidth = text.length * fontSize * 0.5;
  if (align === 'right') return Math.max(x + 4, x + width - estWidth - 4);
  if (align === 'center') return Math.max(x + 4, x + (width - estWidth) / 2);
  return x + 4;
}

export function generatePdfBuffer(doc: ReportExportDocument): Uint8Array {
  const isLandscape = doc.orientation === 'landscape' || doc.columns.length > 6;
  // A4 dimensions in PDF points (72 pt/in)
  const pageW = isLandscape ? 841.89 : 595.28;
  const pageH = isLandscape ? 595.28 : 841.89;
  const marginX = 32;
  const marginTop = 36;
  const marginBottom = 38;
  const contentW = pageW - marginX * 2;

  const colWeights = doc.columns.map((c) => Math.max(6, c.width ?? 14));
  const totalWeight = colWeights.reduce((acc, w) => acc + w, 0) || 1;
  const colWidths = colWeights.map((w) => (w / totalWeight) * contentW);

  const pages: string[][] = [];
  let cmds: string[] = [];
  let cursorY = pageH - marginTop;

  const newPage = () => {
    if (cmds.length > 0) pages.push(cmds);
    cmds = [];
    cursorY = pageH - marginTop;
  };

  const drawRect = (x: number, y: number, w: number, h: number, fillRgb?: string, strokeRgb?: string) => {
    if (fillRgb) cmds.push(`${fillRgb} rg ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
    if (strokeRgb) {
      cmds.push(`0.5 w ${strokeRgb} RG ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re S`);
    }
  };

  const drawText = (
    text: string,
    x: number,
    y: number,
    font: 'F1' | 'F2',
    size: number,
    rgb: string,
  ) => {
    cmds.push(`BT /${font} ${size} Tf ${rgb} rg ${x.toFixed(2)} ${y.toFixed(2)} Td (${pdfEscape(text)}) Tj ET`);
  };

  const drawTableHeader = () => {
    const h = 20;
    const topY = cursorY - h;
    drawRect(marginX, topY, contentW, h, HEADER_BG_RGB, BORDER_RGB);
    let colX = marginX;
    for (let i = 0; i < doc.columns.length; i += 1) {
      const col = doc.columns[i];
      const w = colWidths[i];
      const label = truncateToWidth(sanitizePdfText(col.header), w, 7.5);
      drawText(label, textX(colX, w, label, 7.5, col.align), topY + 6.5, 'F2', 7.5, TEXT_DARK_RGB);
      colX += w;
    }
    cursorY = topY;
  };

  // --- First Page Banner ---
  drawRect(marginX, cursorY - 46, contentW, 46, PRIMARY_RGB);
  drawText(sanitizePdfText(doc.instituteName), marginX + 12, cursorY - 19, 'F2', 13, '1 1 1');
  drawText(sanitizePdfText(doc.title), marginX + 12, cursorY - 35, 'F1', 10, '0.91 0.96 0.94');
  const genLabel = sanitizePdfText(`Generated: ${doc.generatedAt.slice(0, 19).replace('T', ' ')} UTC`);
  drawText(genLabel, pageW - marginX - genLabel.length * 3.8 - 10, cursorY - 19, 'F1', 7, '0.91 0.96 0.94');
  const periodLine = sanitizePdfText(`Period: ${doc.periodLabel}`);
  drawText(periodLine, pageW - marginX - periodLine.length * 3.8 - 10, cursorY - 34, 'F1', 7, '0.91 0.96 0.94');
  cursorY -= 56;

  // --- Applied Filters Strip ---
  const filterEntries = Object.entries(doc.filters).filter(
    ([, v]) => v !== undefined && v !== null && v !== '',
  );
  if (filterEntries.length > 0) {
    const filterText = truncateToWidth(
      `Filters: ${filterEntries.map(([k, v]) => `${k}=${sanitizePdfText(v)}`).join(' | ')}`,
      contentW,
      7.5,
    );
    drawText(filterText, marginX, cursorY - 9, 'F1', 7.5, TEXT_MUTED_RGB);
    cursorY -= 16;
  }

  // --- Summary Cards ---
  if (doc.summary.length > 0) {
    const perRow = Math.min(4, doc.summary.length);
    const cardGap = 8;
    const cardW = (contentW - cardGap * (perRow - 1)) / perRow;
    const cardH = 34;

    for (let i = 0; i < doc.summary.length; i += perRow) {
      if (cursorY - cardH < marginBottom + 30) newPage();
      const slice = doc.summary.slice(i, i + perRow);
      slice.forEach((item, idx) => {
        const cx = marginX + idx * (cardW + cardGap);
        const cy = cursorY - cardH;
        drawRect(cx, cy, cardW, cardH, PRIMARY_SOFT_RGB, BORDER_RGB);
        drawText(truncateToWidth(sanitizePdfText(item.label), cardW, 7), cx + 8, cy + 21, 'F1', 7, TEXT_MUTED_RGB);
        const valStr = truncateToWidth(formatCell(item.value, item.kind), cardW, 9.5);
        drawText(valStr, cx + 8, cy + 8, 'F2', 9.5, TEXT_DARK_RGB);
      });
      cursorY -= cardH + 8;
    }
    cursorY -= 4;
  }

  // --- Table Data ---
  const rowH = 17;
  drawTableHeader();

  if (doc.rows.length === 0) {
    drawRect(marginX, cursorY - 24, contentW, 24, undefined, BORDER_RGB);
    drawText('No records match the selected filters.', marginX + 10, cursorY - 15, 'F1', 8, TEXT_MUTED_RGB);
    cursorY -= 24;
  } else {
    for (let rIdx = 0; rIdx < doc.rows.length; rIdx += 1) {
      if (cursorY - rowH < marginBottom + 16) {
        newPage();
        drawText(
          `${sanitizePdfText(doc.title)} (continued)`,
          marginX,
          cursorY - 10,
          'F2',
          9,
          PRIMARY_RGB,
        );
        cursorY -= 18;
        drawTableHeader();
      }
      const row = doc.rows[rIdx];
      const topY = cursorY - rowH;
      drawRect(marginX, topY, contentW, rowH, rIdx % 2 === 1 ? '0.976 0.988 0.984' : undefined, BORDER_RGB);

      let colX = marginX;
      for (let i = 0; i < doc.columns.length; i += 1) {
        const col = doc.columns[i];
        const w = colWidths[i];
        const rawText = formatCell(row[col.key], col.kind);
        const text = truncateToWidth(rawText, w, 7.2);
        drawText(text, textX(colX, w, text, 7.2, col.align), topY + 5.5, 'F1', 7.2, TEXT_DARK_RGB);
        colX += w;
      }
      cursorY = topY;
    }
  }

  // --- Totals Row ---
  if (doc.totalsRow) {
    if (cursorY - rowH < marginBottom + 16) {
      newPage();
      drawTableHeader();
    }
    const topY = cursorY - 19;
    drawRect(marginX, topY, contentW, 19, HEADER_BG_RGB, BORDER_RGB);
    let colX = marginX;
    for (let i = 0; i < doc.columns.length; i += 1) {
      const col = doc.columns[i];
      const w = colWidths[i];
      const val = doc.totalsRow[col.key];
      if (val !== undefined && val !== null && val !== '') {
        const text = truncateToWidth(formatCell(val, col.kind), w, 7.4);
        drawText(text, textX(colX, w, text, 7.4, col.align), topY + 6, 'F2', 7.4, TEXT_DARK_RGB);
      }
      colX += w;
    }
    cursorY = topY;
  }

  if (cmds.length > 0) pages.push(cmds);

  // Add footers + page numbers to every page
  const totalPages = pages.length;
  const pageStreams = pages.map((pageCmds, idx) => {
    const footerY = 18;
    const left = sanitizePdfText(`${doc.instituteName} - Confidential Institute Report`);
    const right = `Page ${idx + 1} of ${totalPages}`;
    pageCmds.push(
      `0.4 w ${BORDER_RGB} RG ${marginX} ${(footerY + 10).toFixed(2)} m ${(pageW - marginX).toFixed(2)} ${(footerY + 10).toFixed(2)} l S`,
      `BT /F1 7 Tf ${TEXT_MUTED_RGB} rg ${marginX} ${footerY} Td (${pdfEscape(left)}) Tj ET`,
      `BT /F1 7 Tf ${TEXT_MUTED_RGB} rg ${(pageW - marginX - right.length * 4).toFixed(2)} ${footerY} Td (${pdfEscape(right)}) Tj ET`,
    );
    return pageCmds.join('\n');
  });

  // --- Assemble PDF 1.4 Objects with exact byte offsets ---
  const objects: string[] = [];
  const addObj = (body: string): number => {
    objects.push(body);
    return objects.length;
  };

  const catalogId = addObj(''); // placeholder 1
  const pagesId = addObj(''); // placeholder 2
  const fontRegularId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const fontBoldId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');

  const pageObjIds: number[] = [];
  for (const stream of pageStreams) {
    const streamLen = new TextEncoder().encode(stream).length;
    const contentId = addObj(`<< /Length ${streamLen} >>\nstream\n${stream}\nendstream`);
    const pageId = addObj(
      `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${pageW.toFixed(2)} ${pageH.toFixed(2)}] ` +
        `/Resources << /Font << /F1 ${fontRegularId} 0 R /F2 ${fontBoldId} 0 R >> >> ` +
        `/Contents ${contentId} 0 R >>`,
    );
    pageObjIds.push(pageId);
  }

  objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
  objects[pagesId - 1] =
    `<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageObjIds.length} >>`;

  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0];
  let bytePos = 0;

  const pushStr = (s: string) => {
    const b = encoder.encode(s);
    chunks.push(b);
    bytePos += b.length;
  };

  pushStr('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');
  for (let i = 0; i < objects.length; i += 1) {
    offsets.push(bytePos);
    pushStr(`${i + 1} 0 obj\n${objects[i]}\nendobj\n`);
  }

  const xrefOffset = bytePos;
  pushStr(`xref\n0 ${objects.length + 1}\n`);
  pushStr('0000000000 65535 f \n');
  for (let i = 1; i <= objects.length; i += 1) {
    pushStr(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }
  pushStr(
    `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`,
  );

  const out = new Uint8Array(bytePos);
  let writePtr = 0;
  for (const c of chunks) {
    out.set(c, writePtr);
    writePtr += c.length;
  }
  return out;
}
