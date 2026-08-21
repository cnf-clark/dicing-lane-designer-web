import type { FieldErrors } from '../state/designState.ts';

interface DieStreetFieldsProps {
  dieWidthUm: string;
  dieHeightUm: string;
  streetWidthUm: string;
  errors: FieldErrors;
  onChange: (field: 'dieWidthUm' | 'dieHeightUm' | 'streetWidthUm', value: string) => void;
}

/** Ports ask_float's "Die width in X (um)" / "Die height in Y (um)" / "Dicing street/lane width (um)". */
export function DieStreetFields({ dieWidthUm, dieHeightUm, streetWidthUm, errors, onChange }: DieStreetFieldsProps) {
  return (
    <div className="die-street-fields">
      <div className="field">
        <label htmlFor="die-width">Die width in X (um)</label>
        <input
          id="die-width"
          type="number"
          min="0"
          step="any"
          value={dieWidthUm}
          onChange={(e) => onChange('dieWidthUm', e.target.value)}
        />
        {errors.dieWidthUm && <p className="field-error">{errors.dieWidthUm}</p>}
      </div>
      <div className="field">
        <label htmlFor="die-height">Die height in Y (um)</label>
        <input
          id="die-height"
          type="number"
          min="0"
          step="any"
          value={dieHeightUm}
          onChange={(e) => onChange('dieHeightUm', e.target.value)}
        />
        {errors.dieHeightUm && <p className="field-error">{errors.dieHeightUm}</p>}
      </div>
      <div className="field">
        <label htmlFor="street-width">Dicing street/lane width (um)</label>
        <input
          id="street-width"
          type="number"
          min="0"
          step="any"
          value={streetWidthUm}
          onChange={(e) => onChange('streetWidthUm', e.target.value)}
        />
        {errors.streetWidthUm && <p className="field-error">{errors.streetWidthUm}</p>}
      </div>
    </div>
  );
}
