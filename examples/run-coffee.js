// Демонстрация движка: расчёт модели кофейни на дефолтах.
// Запуск: node examples/run-coffee.js
import { runModel } from '../src/engine/model.js';
import { coffeeShop } from '../src/niches/coffeeShop.js';
import { loadTaxRules } from '../src/data/loadTaxRules.js';

const fmt = (n) => new Intl.NumberFormat('ru-RU').format(n) + ' ₸';

const r = runModel(coffeeShop, {}, {
  regime: 'simplified',
  horizonMonths: 36,
  taxRules: loadTaxRules(),
});

const s = r.summary;
console.log(`Ниша: ${coffeeShop.name} (режим: упрощёнка)\n`);
console.log('Стартовые инвестиции:');
for (const c of r.capex.breakdown) console.log(`  ${c.label.padEnd(22)} ${fmt(c.amount)}`);
console.log(`  ${'Резерв (30%)'.padEnd(22)} ${fmt(r.capex.reserve)}`);
console.log(`  ${'ИТОГО старт'.padEnd(22)} ${fmt(s.initialInvestment)}\n`);

console.log('Устойчивый месяц:');
console.log(`  Выручка/мес           ${fmt(s.plannedMonthlyRevenue)}`);
console.log(`  Чистая прибыль/мес    ${fmt(s.steadyStateNetProfit)}`);
console.log(`  Рентабельность        ${(s.steadyStateMargin * 100).toFixed(1)}%\n`);

console.log('Итоги:');
console.log(`  Окупаемость           ${s.paybackMonth} мес`);
console.log(`  Точка безубыточности   ${fmt(s.breakEvenRevenueMonthly)}/мес  (~${s.breakEvenUnits.value} ${s.breakEvenUnits.label})`);
console.log(`  НДС обязателен?       ${s.vat.registrationRequired ? 'да' : 'нет'} (оборот ${fmt(s.vat.annualRevenue)}/год, порог ${fmt(s.vat.thresholdTenge)})`);
