// Бухгалтерский формат чисел: # ### ###.## ; (# ### ###.##) ; -
// Пробел — разделитель тысяч, точка — дробная часть (до 2 знаков),
// отрицательные в скобках, ноль — прочерк.
function grouped(abs) {
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(abs).replace(/,/g, ' ');
}

export function num(value) {
  const v = Math.round((value + Number.EPSILON) * 100) / 100;
  if (v === 0) return '-';
  const body = grouped(Math.abs(v));
  return v < 0 ? `(${body})` : body;
}

// То же, но с валютой. Ноль — прочерк (третья секция формата).
export function tenge(value) {
  const v = Math.round((value + Number.EPSILON) * 100) / 100;
  if (v === 0) return '-';
  const body = grouped(Math.abs(v));
  return v < 0 ? `(${body}) ₸` : `${body} ₸`;
}

export const percent = (x) => (x * 100).toFixed(1).replace('.', ',') + '%';
