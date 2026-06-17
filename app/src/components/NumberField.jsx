// Поле ввода числа с разделением разрядов пробелами (3 000 000).
// Нативный <input type="number"> не умеет показывать пробелы, поэтому
// используем текстовое поле: показываем сгруппированное значение,
// а наружу отдаём чистое число.
function group(n) {
  return new Intl.NumberFormat('en-US').format(n).replace(/,/g, ' ');
}

export default function NumberField({ value, onChange, className, placeholder = '0' }) {
  return (
    <input
      className={className}
      type="text"
      inputMode="numeric"
      value={value === 0 ? '' : group(value)}
      placeholder={placeholder}
      onChange={(e) => {
        const digits = e.target.value.replace(/[^\d]/g, '');
        onChange(digits === '' ? 0 : Number(digits));
      }}
      onFocus={(e) => e.target.select()}
    />
  );
}
