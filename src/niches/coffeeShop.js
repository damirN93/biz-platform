// Конфиг ниши «Кофейня». Только данные — вся логика расчёта в движке.
// Источники и обоснование дефолтов: docs/niche-coffee.md (ресёрч 2026).

export const coffeeShop = {
  slug: 'coffee-shop',
  name: 'Кофейня',
  city: 'almaty',
  tags: ['food'], // для фильтрации шагов роадмапа (СЭС, разрешения общепита)
  reserveRate: 0.3, // рекомендованный резерв к смете старта

  assumptions: [
    { key: 'avgCheck', label: 'Средний чек, ₸', default: 1300, min: 800, max: 5000 },
    { key: 'checksPerDay', label: 'Чеков в день', default: 100, min: 10, max: 300 },
    { key: 'workDays', label: 'Рабочих дней в месяце', default: 30, min: 20, max: 31 },
    { key: 'areaSqm', label: 'Площадь, м²', default: 40, min: 10, max: 120 },
    { key: 'rentPerSqm', label: 'Аренда, ₸/м²/мес', default: 8000, min: 3000, max: 20000 },
    { key: 'staffCount', label: 'Сотрудников (бариста)', default: 2, min: 1, max: 10 },
    { key: 'salaryGross', label: 'Зарплата бариста, ₸/мес (gross)', default: 220000, min: 85000, max: 500000 },
    { key: 'foodcostRate', label: 'Фудкост, доля выручки', default: 0.3, min: 0.15, max: 0.5 },
    { key: 'utilities', label: 'Коммуналка, ₸/мес', default: 80000, min: 0, max: 400000 },
    { key: 'marketing', label: 'Маркетинг, ₸/мес', default: 60000, min: 0, max: 500000 },
    { key: 'rampUpMonths', label: 'Выход на плановую выручку, мес', default: 5, min: 0, max: 12 },
  ],

  capex: [
    { key: 'equipment', label: 'Оборудование', default: 3432000 },
    { key: 'renovation', label: 'Ремонт и дизайн', default: 1029000 },
    { key: 'docs', label: 'Оформление', default: 686000 },
    { key: 'launchAds', label: 'Реклама на открытие', default: 549000 },
    { key: 'initStock', label: 'Первая закупка', default: 961000 },
  ],

  opex: [
    { key: 'rent', label: 'Аренда', formula: 'areaSqm * rentPerSqm' },
    { key: 'payroll', label: 'ФОТ + взносы', formula: 'staffCount * salaryGross * payrollBurden' },
    { key: 'cogs', label: 'Сырьё (фудкост)', formula: 'revenue * foodcostRate' },
    { key: 'utilities', label: 'Коммуналка', formula: 'utilities' },
    { key: 'marketing', label: 'Маркетинг', formula: 'marketing' },
  ],

  revenueDrivers: [
    { key: 'revenue', formula: 'avgCheck * checksPerDay * workDays', rampUp: 'rampUpMonths' },
  ],

  breakEvenUnit: { label: 'чеков в день', formula: 'avgCheck * workDays' },
};
