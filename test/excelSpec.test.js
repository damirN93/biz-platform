import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runModel } from '../src/engine/model.js';
import { buildExcelSpec } from '../src/export/excelSpec.js';
import { coffeeShop } from '../src/niches/coffeeShop.js';
import { loadTaxRules } from '../src/data/loadTaxRules.js';

const taxRules = loadTaxRules();

function spec(overrides = {}, opts = {}) {
  const result = runModel(coffeeShop, overrides, {
    regime: 'simplified',
    legalForm: 'ip',
    horizonMonths: 36,
    taxRules,
    ...opts,
  });
  return buildExcelSpec(coffeeShop, result, taxRules, { exportedOn: '2026-07-09' });
}

// Ячейка может быть примитивом или { v, fmt, ... }
const val = (cell) => (cell && typeof cell === 'object' ? cell.v : cell);

function findRow(sheet, label) {
  return sheet.rows.find((r) => val(r[0]) === label);
}

test('спецификация: четыре листа и имя файла', () => {
  const s = spec();
  assert.equal(s.filename, 'finmodel-coffee-shop-simplified.xlsx');
  assert.deepEqual(
    s.sheets.map((sh) => sh.name),
    ['Сводка', 'P&L по месяцам', 'Инвестиции', 'Допущения'],
  );
});

test('сводка: ключевые показатели совпадают с результатом модели', () => {
  const s = spec();
  const summary = s.sheets[0];
  assert.equal(val(findRow(summary, 'Стартовые вложения (с резервом)')[1]), 8654100);
  assert.equal(val(findRow(summary, 'Плановая выручка, ₸/мес')[1]), 3900000);
  assert.equal(val(findRow(summary, 'Чистая прибыль (устойчивый месяц), ₸/мес')[1]), 1623400);
  assert.equal(val(findRow(summary, 'Окупаемость, мес')[1]), 9);
  assert.equal(val(findRow(summary, 'Налоговый режим')[1]), 'Упрощёнка');
  assert.equal(val(findRow(summary, 'Дата выгрузки')[1]), '2026-07-09');
  // НДС: при дефолтах оборот выше порога — в сводке предупреждение
  assert.ok(summary.rows.some((r) => String(val(r[0])).includes('превышает порог')));
});

test('P&L: строка на каждый месяц горизонта, колонки по опексу ниши', () => {
  const s = spec();
  const pnl = s.sheets[1];
  assert.equal(pnl.rows.length, 1 + 36); // заголовок + 36 месяцев
  const head = pnl.rows[0].map(val);
  assert.deepEqual(head.slice(0, 2), ['Месяц', 'Выручка']);
  for (const item of coffeeShop.opex) assert.ok(head.includes(item.label));
  // устойчивый месяц: цифры из эталонного теста модели
  const last = pnl.rows[pnl.rows.length - 1].map(val);
  assert.equal(last[0], 36);
  assert.equal(last[1], 3900000); // выручка
  assert.equal(last[head.indexOf('Налог')], 156000);
  assert.equal(last[head.indexOf('Чистая прибыль')], 1623400);
});

test('инвестиции: статьи, резерв и итог', () => {
  const s = spec();
  const capex = s.sheets[2];
  assert.equal(val(findRow(capex, 'Оборудование')[1]), 3432000);
  assert.equal(val(findRow(capex, 'Резерв на непредвиденное (30%)')[1]), 1997100);
  assert.equal(val(findRow(capex, 'Итого стартовых вложений')[1]), 8654100);
  // у статей есть источник оценки
  assert.match(String(val(findRow(capex, 'Оборудование')[2])), /Poster POS/);
});

test('допущения: значение в расчёте отражает override, дефолт сохраняется', () => {
  const s = spec({ avgCheck: 2000 });
  const sheet = s.sheets[3];
  const row = findRow(sheet, 'Средний чек, ₸');
  assert.equal(val(row[1]), 2000); // в расчёте
  assert.equal(val(row[2]), 1300); // по умолчанию
  assert.match(String(val(row[4])), /американо/); // источник из конфига ниши
});

test('финансирование: лист появляется только с кредитом и сходится с движком', async () => {
  const { applyFinancing } = await import('../src/engine/financing.js');
  const result = runModel(coffeeShop, {}, { regime: 'simplified', legalForm: 'ip', horizonMonths: 36, taxRules });
  const params = { principal: 6_000_000, annualRate: 0.21, termMonths: 36 };
  const financing = { params, ...applyFinancing(result, params) };
  const withLoan = buildExcelSpec(coffeeShop, result, taxRules, { financing, exportedOn: '2026-07-10' });

  assert.deepEqual(
    withLoan.sheets.map((sh) => sh.name),
    ['Сводка', 'P&L по месяцам', 'Инвестиции', 'Финансирование', 'Допущения'],
  );
  const sheet = withLoan.sheets[3];
  assert.equal(val(findRow(sheet, 'Платёж, ₸/мес')[1]), financing.loan.payment);
  assert.equal(val(findRow(sheet, 'Собственные средства')[1]), 2_654_100);
  assert.equal(val(findRow(sheet, 'Покрытие платежа прибылью (DSCR)')[1]), financing.dscr);
  // график: заголовок + 36 месяцев
  const headIdx = sheet.rows.findIndex((r) => val(r[0]) === 'Месяц');
  assert.equal(sheet.rows.length - headIdx - 1, 36);

  // без кредита листа нет
  assert.ok(!spec().sheets.some((sh) => sh.name === 'Финансирование'));
});

test('допущения: налоговые параметры и мета-блок с датой актуальности', () => {
  const s = spec();
  const sheet = s.sheets[3];
  assert.equal(val(findRow(sheet, 'Упрощёнка')[1]), taxRules.regimes.simplified.rate);
  assert.equal(val(findRow(sheet, 'МРП')[1]), taxRules.baseUnits.mrp.value);
  assert.equal(val(findRow(sheet, 'Действует с')[1]), taxRules._meta.validFrom);
  // дисклеймер обязателен
  assert.ok(sheet.rows.some((r) => String(val(r[0])).includes('не являются налоговой консультацией')));
});
