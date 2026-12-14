import ExcelJS from 'exceljs';

export function deduplicateRecords(
  records: Array<Record<string, string>>
): Array<Record<string, string>> {
  const seen = new Set<string>();
  const out: Array<Record<string, string>> = [];
  for (const row of records) {
    const key = JSON.stringify(row);
    if (!seen.has(key)) {
      seen.add(key);
      out.push(row);
    }
  }
  return out;
}

export function exportRecordsToCsv(
  columns: string[],
  records: Array<Record<string, string>>
): string {
  const escapeCell = (val: string) => {
    const s = String(val ?? '');
    if (/[",\n\r]/.test(s)) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const headerLine = columns.map(escapeCell).join(',');
  const lines = records.map((r) => columns.map((c) => escapeCell(r[c] ?? '')).join(','));
  return [headerLine, ...lines].join('\n');
}

export function exportRecordsToTxt(
  columns: string[],
  records: Array<Record<string, string>>
): string {
  return records
    .map((r, i) => `Record ${i + 1}\n` + columns.map((c) => `  ${c}: ${r[c] ?? ''}`).join('\n'))
    .join('\n\n');
}

export function exportRecordsToHtml(
  title: string,
  columns: string[],
  records: Array<Record<string, string>>
): string {
  const esc = (v: string) =>
    String(v ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  const ths = columns.map((c) => `<th>${esc(c)}</th>`).join('');
  const trs = records
    .map((r) => `<tr>${columns.map((c) => `<td>${esc(r[c] ?? '')}</td>`).join('')}</tr>`)
    .join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><title>${esc(title)}</title>
<style>body{font-family:sans-serif;padding:24px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #cbd5e1;padding:8px;text-align:left}th{background:#f1f5f9}</style>
</head>
<body><h1>${esc(title)}</h1><table><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table></body>
</html>`;
}

export async function exportRecordsToXlsxBuffer(
  sheetName: string,
  columns: string[],
  records: Array<Record<string, string>>
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(sheetName.slice(0, 31) || 'Extraction');
  ws.columns = columns.map((c) => ({ header: c, key: c, width: 24 }));
  for (const row of records) {
    ws.addRow(row);
  }
  const arrayBuffer = await wb.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

export function parseNetscapeBookmarksHtml(
  html: string
): Array<{ title: string; url: string; folder: string }> {
  const results: Array<{ title: string; url: string; folder: string }> = [];
  const regex = /<A\s+[^>]*HREF="([^"]+)"[^>]*>([^<]+)<\/A>/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(html)) !== null) {
    const url = match[1].trim();
    const title = match[2].trim();
    if (/^https?:\/\//i.test(url)) {
      results.push({ title: title || url, url, folder: 'Imported' });
    }
  }
  return results;
}
