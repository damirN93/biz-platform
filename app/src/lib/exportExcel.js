// Рендер спецификации выгрузки (src/export/excelSpec.js) в .xlsx через exceljs
// и скачивание в браузере. Вся логика содержимого — в чистой спецификации;
// здесь только перевод в формат exceljs и клик по blob-ссылке.

import ExcelJS from 'exceljs';

// Бухгалтерский формат, как в UI (app/src/lib/format.js): группировка разрядов,
// отрицательные в скобках, ноль — прочерк.
const NUM_FMT = {
  money: '#,##0;(#,##0);"-"',
  int: '#,##0',
  percent: '0.0%',
};

export function buildWorkbook(spec) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'biz-platform';
  wb.created = new Date();

  for (const sheetSpec of spec.sheets) {
    const ws = wb.addWorksheet(sheetSpec.name);
    (sheetSpec.widths ?? []).forEach((w, i) => {
      ws.getColumn(i + 1).width = w;
    });
    for (const rowSpec of sheetSpec.rows) {
      const row = ws.addRow(rowSpec.map((c) => (c && typeof c === 'object' ? c.v : c)));
      rowSpec.forEach((c, i) => {
        if (!c || typeof c !== 'object') return;
        const cell = row.getCell(i + 1);
        if (c.fmt) cell.numFmt = NUM_FMT[c.fmt];
        if (c.bold) cell.font = { bold: true };
        if (c.wrap) cell.alignment = { wrapText: true, vertical: 'top' };
      });
    }
  }
  return wb;
}

export async function downloadExcel(spec) {
  const wb = buildWorkbook(spec);
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = spec.filename;
  a.click();
  URL.revokeObjectURL(url);
}
