import { useMemo, useState } from 'react';
import cnfLogo from './assets/cnf-logo.webp';
import cnfLogoDark from './assets/cnf-logo-dark.webp';
import './App.css';
import { CenterModeToggle } from './components/CenterModeToggle.tsx';
import { DesignSummary } from './components/DesignSummary.tsx';
import { DieStreetFields } from './components/DieStreetFields.tsx';
import { ExportPanel } from './components/ExportPanel.tsx';
import { PreviewCanvas } from './components/PreviewCanvas.tsx';
import { WaferSizeField } from './components/WaferSizeField.tsx';
import type { CenterMode } from './model/designParams.ts';
import { computeDesignState, DEFAULT_INPUTS, MAX_GRID_ROWS_COLS, type RawInputs } from './state/designState.ts';

export function App() {
  const [inputs, setInputs] = useState<RawInputs>(DEFAULT_INPUTS);
  const state = useMemo(() => computeDesignState(inputs), [inputs]);

  function setField<K extends keyof RawInputs>(field: K, value: RawInputs[K]) {
    setInputs((prev) => ({ ...prev, [field]: value }));
  }

  return (
    <div className="app">
      <header>
        <div className="header-text">
          <h1>Dicing Lane Designer</h1>
          <p className="subtitle">
            Design a wafer dicing-lane (street) layout and export it as a GDSII file or a 1-bit BMP lane mask
            &mdash; entirely in your browser, no server involved.
          </p>
        </div>
        <picture>
          <source media="(prefers-color-scheme: dark)" srcSet={cnfLogoDark} />
          <img
            className="header-logo"
            src={cnfLogo}
            alt="Cornell NanoScale Facility"
            width={300}
            height={101}
          />
        </picture>
      </header>

      <div className="layout">
        <section className="form-panel">
          <div className="form-section">
            <h2 className="section-title">Wafer</h2>
            <WaferSizeField
              value={inputs.waferDiameterMm}
              error={state.errors.waferDiameterMm}
              onChange={(value) => setField('waferDiameterMm', value)}
            />
          </div>
          <div className="form-section">
            <h2 className="section-title">Die &amp; streets</h2>
            <DieStreetFields
              dieWidthUm={inputs.dieWidthUm}
              dieHeightUm={inputs.dieHeightUm}
              streetWidthUm={inputs.streetWidthUm}
              errors={state.errors}
              onChange={(field, value) => setField(field, value)}
            />
            <CenterModeToggle
              value={inputs.centerMode}
              onChange={(value: CenterMode) => setField('centerMode', value)}
            />
          </div>

          {state.noFit && (
            <p className="no-fit-warning">
              No dies fit on this wafer with these dimensions (columns={state.fit?.columns ?? 0}, rows=
              {state.fit?.rows ?? 0}). Try a smaller die or street width, a larger wafer, or &quot;die at
              center&quot; instead of &quot;street at center&quot;.
            </p>
          )}

          {state.gridTooLarge && (
            <p className="no-fit-warning">
              Grid too large: the design would need more than {MAX_GRID_ROWS_COLS} dies along one axis or the
              other. Try a larger die or street width.
            </p>
          )}

          <div className="form-section">
            <h2 className="section-title">Export</h2>
            <ExportPanel
              filename={inputs.filename}
              onFilenameChange={(value) => setField('filename', value)}
              params={state.params}
              laneRects={state.laneRects}
              waferOutline={state.waferOutline}
              disabled={!state.ready}
            />
          </div>
        </section>

        <section className="preview-panel">
          {state.params ? (
            <>
              <h2 className="section-title">Preview</h2>
              <PreviewCanvas params={state.params} waferOutline={state.waferOutline} />
              <DesignSummary params={state.params} />
            </>
          ) : (
            <p className="preview-placeholder">
              {state.noFit || state.gridTooLarge
                ? 'Adjust the values above to see a preview.'
                : 'Enter valid values above to see a preview.'}
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
