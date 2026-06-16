const nf = new Intl.NumberFormat('ru-RU');

export const tenge = (n) => nf.format(Math.round(n)) + ' ₸';

// Компактно: 8 654 100 -> "8,65 млн"
export function compact(n) {
  const abs = Math.abs(n);
  if (abs >= 1_000_000) return (n / 1_000_000).toFixed(2).replace('.', ',') + ' млн';
  if (abs >= 1_000) return Math.round(n / 1000) + ' тыс';
  return nf.format(Math.round(n));
}

export const percent = (x) => (x * 100).toFixed(1).replace('.', ',') + '%';
