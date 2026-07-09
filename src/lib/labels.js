// Подписи налоговых режимов и организационных форм — единый источник для всех
// экранов. Массивы (для чипов-переключателей) и карты key->label (для вывода).

export const FORMS = [
  { key: 'ip', label: 'ИП' },
  { key: 'too', label: 'ТОО' },
];

export const REGIMES = [
  { key: 'self_employed', label: 'Самозанятый' },
  { key: 'simplified', label: 'Упрощёнка' },
  { key: 'general', label: 'ОУР' },
];

export const FORM_LABEL = Object.fromEntries(FORMS.map((f) => [f.key, f.label]));
export const REGIME_LABEL = Object.fromEntries(REGIMES.map((r) => [r.key, r.label]));
