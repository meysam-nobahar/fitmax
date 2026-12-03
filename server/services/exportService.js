import ExcelJS from 'exceljs';

function escapeCsv(v) {
  const s = v == null ? '' : String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Build a CSV string with a UTF-8 BOM so Excel opens Persian text correctly. */
export function toCsv(rows) {
  const lines = rows.map((r) => r.map(escapeCsv).join(','));
  return '\uFEFF' + lines.join('\r\n');
}

/** Build an .xlsx workbook (RTL worksheet view) from headers + rows. */
export async function buildXlsx(sheetName, headers, rows) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(sheetName, { views: [{ rightToLeft: true }] });
  ws.addRow(headers);
  for (const r of rows) ws.addRow(r);
  ws.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE31B32' } };
  ws.columns.forEach((col, i) => {
    let max = headers[i] ? String(headers[i]).length : 10;
    ws.eachRow({ includeEmpty: false }, (row) => {
      const cell = row.getCell(i + 1);
      const len = cell.value ? String(cell.value).length : 0;
      if (len > max) max = len;
    });
    col.width = Math.min(40, Math.max(10, max + 2));
  });
  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf);
}
