import { WAFER_PRESETS_MM } from '../state/designState.ts';

interface WaferSizeFieldProps {
  value: string;
  error?: string;
  onChange: (value: string) => void;
}

/**
 * Ports ask_wafer_diameter's "[1] 100mm [2] 150mm [3] 200mm ...or type a
 * custom diameter" -- as clickable presets instead of typed shortcut codes
 * (curses had no buttons), plus a free-form field for any custom diameter.
 */
export function WaferSizeField({ value, error, onChange }: WaferSizeFieldProps) {
  return (
    <div className="field">
      <label htmlFor="wafer-diameter">Wafer diameter (mm)</label>
      <div className="preset-row">
        {WAFER_PRESETS_MM.map((mm) => (
          <button
            key={mm}
            type="button"
            className={Number(value) === mm ? 'preset-button preset-button--active' : 'preset-button'}
            onClick={() => onChange(String(mm))}
          >
            {mm} mm
          </button>
        ))}
      </div>
      <input
        id="wafer-diameter"
        type="number"
        min="0"
        step="any"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Custom diameter (mm)"
      />
      {error && <p className="field-error">{error}</p>}
    </div>
  );
}
