// Сквозное демо: ответы -> юр-опросник -> персональный роадмап.
// Запуск: node examples/run-roadmap.js
import { recommend } from '../src/engine/legalWizard.js';
import { buildRoadmap } from '../src/engine/roadmap.js';
import { coffeeShop } from '../src/niches/coffeeShop.js';
import { loadTaxRules } from '../src/data/loadTaxRules.js';

const answers = { annualRevenue: 46_800_000, employees: 2, isCitizen: true };

const rec = recommend(answers, loadTaxRules());
const roadmap = buildRoadmap({
  legalForm: rec.legalForm,
  nicheTags: coffeeShop.tags,
  vatRequired: rec.vatRequired,
  hasEmployees: answers.employees > 0,
});

console.log(`Ниша: ${coffeeShop.name}`);
console.log(`Форма: ${rec.legalForm.toUpperCase()}, режим: ${rec.regime}, НДС: ${rec.vatRequired ? 'да' : 'нет'}\n`);
console.log('Роадмап запуска:');
roadmap.forEach((s, i) => {
  console.log(`  ${i + 1}. ${s.title}  (${s.estimate})`);
});
