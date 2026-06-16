export default function AssumptionSlider({ def, value, display, onChange, hint }) {
  return (
    <div className="ctrl">
      <div className="crow">
        <span className="l">{def.label.replace(/,.*$/, '')}</span>
        <span className="v">
          {display.text}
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
