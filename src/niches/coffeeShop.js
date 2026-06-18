// Конфиг ниши «Кофейня». Только данные — вся логика расчёта в движке.
// Источники и обоснование дефолтов: docs/niche-coffee.md (ресёрч 2026).

export const coffeeShop = {
  slug: 'coffee-shop',
  name: 'Кофейня',
  city: 'almaty',
  tags: ['food'], // для фильтрации шагов роадмапа (СЭС, разрешения общепита)
  reserveRate: 0.3, // рекомендованный резерв к смете старта

  // confidence: 'high' | 'medium' | 'low' — насколько дефолт/границы обоснованы
  assumptions: [
    { key: 'avgCheck', label: 'Средний чек, ₸', default: 1300, min: 800, max: 5000, unit: 'tenge', confidence: 'medium',
      source: 'Цены 2026: американо ~880, капучино ~1160, латте ~1200 ₸ + ~20% на еду/допродажи. Низ — около самого дешёвого напитка.' },
    { key: 'checksPerDay', label: 'Чеков в день', default: 100, min: 10, max: 300, unit: 'count', confidence: 'medium',
      source: 'Бенчмарк безубыточности ~100 чашек/день (Informburo). Удачная точка «кофе с собой» — 100–200; 300 — запас.' },
    { key: 'workDays', label: 'Рабочих дней в месяце', default: 30, min: 20, max: 31, unit: 'count', confidence: 'high',
      source: '20 ≈ только будни, 31 = ежедневно.' },
    { key: 'areaSqm', label: 'Площадь, м²', default: 40, min: 10, max: 120, unit: 'sqm', confidence: 'low',
      source: '«Кофе с собой» 5–15 м², мини-кафе от 70 м². 40 — формат с небольшой посадкой; верх условный.' },
    { key: 'rentPerSqm', label: 'Аренда, ₸/м²/мес', default: 8000, min: 3000, max: 20000, unit: 'tenge', confidence: 'medium',
      source: 'Общепит Алматы 4 500–14 667 ₸/м² (Krisha/OLX, 2026). Шире вниз — регионы/окраины, вверх — прайм/ТРЦ.' },
    { key: 'staffCount', label: 'Сотрудников (бариста)', default: 2, min: 1, max: 10, unit: 'count', confidence: 'low',
      source: '1 — соло, до 10 — несколько смен/большой формат.' },
    { key: 'salaryGross', label: 'Зарплата бариста, ₸/мес (gross)', default: 220000, min: 85000, max: 500000, unit: 'tenge', confidence: 'medium',
      source: 'Бариста 200–300 тыс. ₸ (OLX Алматы, 2026). Нижняя граница = МЗП 2026 (85 000 ₸) — меньше нельзя по закону.' },
    { key: 'foodcostRate', label: 'Фудкост, доля выручки', default: 0.3, min: 0.15, max: 0.5, unit: 'rate', confidence: 'medium',
      source: 'Типично ~30% (25–35%), наценка на кофе 200–300%. Вне 15–50% кофейня нежизнеспособна.' },
    { key: 'utilities', label: 'Коммуналка, ₸/мес', default: 80000, min: 0, max: 400000, unit: 'tenge', confidence: 'low',
      source: 'Оценка по площади (электричество, вода, отопление, интернет). Реальные тарифы РК не уточнены.' },
    { key: 'marketing', label: 'Маркетинг, ₸/мес', default: 60000, min: 0, max: 500000, unit: 'tenge', confidence: 'low',
      source: 'Оценка (SMM, таргет, промо). Часто привязан к % от выручки.' },
    { key: 'rampUpMonths', label: 'Выход на плановую выручку, мес', default: 5, min: 0, max: 12, unit: 'months', confidence: 'low',
      source: 'Набор постоянных клиентов обычно за 4–6 мес; конверсия уличного трафика ~2%.' },
  ],

  capex: [
    { key: 'equipment', label: 'Оборудование', default: 3432000, source: 'Кофемашина, кофемолка, холодильник, барная стойка (Poster POS KZ, 2026)' },
    { key: 'renovation', label: 'Ремонт и дизайн', default: 1029000, source: 'Poster POS KZ, 2026' },
    { key: 'docs', label: 'Оформление', default: 686000, source: 'Регистрация и документы; зависит от формы (Poster POS KZ, 2026)' },
    { key: 'launchAds', label: 'Реклама на открытие', default: 549000, source: 'Poster POS KZ, 2026' },
    { key: 'initStock', label: 'Первая закупка', default: 961000, source: 'Стартовый запас сырья/товара (Poster POS KZ, 2026)' },
  ],

  opex: [
    { key: 'rent', label: 'Аренда', formula: 'areaSqm * rentPerSqm' },
    { key: 'payroll', label: 'ФОТ + взносы', formula: 'staffCount * salaryGross * payrollBurden + staffCount * snPerEmployee' },
    { key: 'cogs', label: 'Сырьё (фудкост)', formula: 'revenue * foodcostRate' },
    { key: 'utilities', label: 'Коммуналка', formula: 'utilities' },
    { key: 'marketing', label: 'Маркетинг', formula: 'marketing' },
  ],

  revenueDrivers: [
    { key: 'revenue', formula: 'avgCheck * checksPerDay * workDays', rampUp: 'rampUpMonths' },
  ],

  breakEvenUnit: { label: 'чеков в день', formula: 'avgCheck * workDays' },
};
