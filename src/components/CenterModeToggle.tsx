import type { CenterMode } from '../model/designParams.ts';

interface CenterModeToggleProps {
  value: CenterMode;
  onChange: (value: CenterMode) => void;
}

/** Ports ask_center_mode's "[D] A die  [S] A street (crosshair)". */
export function CenterModeToggle({ value, onChange }: CenterModeToggleProps) {
  return (
    <div className="field">
      <span className="field-label">What sits at the exact center of the wafer?</span>
      <div className="toggle-row">
        <label>
          <input type="radio" name="center-mode" checked={value === 'die'} onChange={() => onChange('die')} />A die
        </label>
        <label>
          <input type="radio" name="center-mode" checked={value === 'street'} onChange={() => onChange('street')} />A
          street (crosshair)
        </label>
      </div>
    </div>
  );
}
