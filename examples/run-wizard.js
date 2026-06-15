// Демонстрация юр-опросника. Запуск: node examples/run-wizard.js
import { recommend } from '../src/engine/legalWizard.js';
import { loadTaxRules } from '../src/data/loadTaxRules.js';

const tax = loadTaxRules();
const forms = { ip: 'ИП', too: 'ТОО' };
const regimes = { self_employed: 'Самозанятый', simplified: 'Упрощёнка', general: 'ОУР' };

const cases = [
  { title: 'Кофейня, соло, 2 бариста, оборот 46,8 млн/год',
    a: { annualRevenue: 46_800_000, employees: 2, isCitizen: true } },
  { title: 'Фрилансер, без сотрудников, оборот 10 млн/год',
    a: { annualRevenue: 10_000_000, employees: 0, isCitizen: true } },
  { title: 'Стартап с соучредителем и инвестициями',
    a: { annualRevenue: 30_000_000, hasCoFounders: true, wantsInvestment: true, clientsB2B: true } },
];

for (const c of cases) {
  const res = recommend(c.a, tax);
  console.log(`\n=== ${c.title} ===`);
  console.log(`Форма:  ${forms[res.legalForm]} — ${res.legalFormReason}`);
  console.log(`Режим:  ${regimes[res.regime]} — ${res.regimeReason}`);
  console.log(`НДС:    ${res.vatRequired ? 'обязателен' : 'не требуется'}`);
  if (res.estimatedAnnualTax !== null) {
    console.log(`Налог:  ~${res.estimatedAnnualTax.toLocaleString('ru-RU')} ₸/год (с оборота)`);
  }
  for (const w of res.warnings) console.log(`  ⚠ ${w}`);
}
