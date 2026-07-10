import NumberField from './NumberField.jsx';

// Поле допущения: редактируемое число (с группировкой разрядов) + слайдер.
// Для допущений-долей (фудкост 0.3) display задаёт toInput/fromInput —
// в поле пользователь видит и вводит проценты (30), в модель уходит доля.
export default function AssumptionSlider({ def, value, display, onChange, hint }) {
  const toInput = display.toInput ?? ((v) => v);
  const fromInput = display.fromInput ?? ((n) => n);
  return (
    <div className="f">
      <div className="f-h">
        <span className="f-l">{def.label.replace(/,.*$/, '')}</span>
        <span className="f-in">
          <NumberField value={toInput(value)} onChange={(n) => onChange(fromInput(n))} />
          {display.unit && <span className="u">{display.unit}</span>}
        </span>
      </div>
      <input
        type="range"
        min={def.min}
        max={def.max}
        step={display.step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      {hint && <div className="hint">{hint}</div>}
    </div>
  );
}
