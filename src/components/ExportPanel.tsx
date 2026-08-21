import { useMemo, useState } from 'react';
import {
  buildBmpFile,
  DEFAULT_POLARITY,
  DEFAULT_UM_PER_PX,
  formatBytes,
  planBmpExport,
  type LanePolarity,
} from '../bmp/bmpExport.ts';
import { withExtension } from '../filename.ts';
import { saveBytes, type SaveFileType } from '../fileSave.ts';
import { buildGdsFile } from '../gds/gdsExport.ts';
import type { Point } from '../geometry/point.ts';
import type { Rect } from '../geometry/rect.ts';
import type { DesignParams } from '../model/designParams.ts';

interface ExportPanelProps {
  filename: string;
  onFilenameChange: (value: string) => void;
  params: DesignParams | null;
  laneRects: Rect[];
  waferOutline: Point[];
  disabled: boolean;
}

const GDS_TYPE: SaveFileType = {
  description: 'GDSII file',
  mimeType: 'application/octet-stream',
  extension: '.gds',
};
const BMP_TYPE: SaveFileType = { description: 'Bitmap image', mimeType: 'image/bmp', extension: '.bmp' };

/**
 * Ports ui.py's screen_filename + write_gds + screen_done, and adds the
 * BMP raster export alongside it (see bmp/bmpExport.ts). Both formats
 * share the one filename field, each swapping in its own extension.
 *
 * Resolution and polarity live here as component state rather than in
 * RawInputs: they only affect the bytes written at export time, not the
 * design itself or the preview, so there is nothing for the shared design
 * state to derive from them.
 */
export function ExportPanel({ filename, onFilenameChange, params, laneRects, waferOutline, disabled }: ExportPanelProps) {
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [umPerPx, setUmPerPx] = useState(DEFAULT_UM_PER_PX);
  const [polarity, setPolarity] = useState<LanePolarity>(DEFAULT_POLARITY);

  const plan = useMemo(() => (params ? planBmpExport(params, umPerPx) : null), [params, umPerPx]);

  async function save(bytes: Uint8Array<ArrayBuffer>, name: string, type: SaveFileType) {
    const outcome = await saveBytes(bytes, name, type);
    if (outcome === 'cancelled') return;
    setStatus(`${outcome === 'saved' ? 'Wrote' : 'Downloaded'} ${name}`);
  }

  async function handleGdsExport() {
    const name = withExtension(filename, '.gds');
    await save(buildGdsFile({ laneRects, waferOutline }), name, GDS_TYPE);
  }

  async function handleBmpExport() {
    if (!params || !plan || plan.error !== null) return;
    const name = withExtension(filename, '.bmp');
    setBusy(true);
    setStatus(`Rendering ${plan.widthPx} x ${plan.heightPx} px...`);
    try {
      // Yield once so the status above paints before the encode blocks the
      // main thread, which it can do for a second or two on large images.
      await new Promise((resolve) => setTimeout(resolve, 0));
      await save(buildBmpFile({ params, laneRects, plan, polarity }), name, BMP_TYPE);
    } catch (err) {
      setStatus(`BMP export failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="export-panel">
      <div className="field">
        <label htmlFor="filename">Export filename</label>
        <input id="filename" type="text" value={filename} onChange={(e) => onFilenameChange(e.target.value)} />
      </div>

      <button type="button" disabled={disabled || busy} onClick={() => void handleGdsExport()}>
        Export GDSII
      </button>

      <fieldset className="bmp-options">
        <legend>BMP (1-bit lane mask)</legend>
        <div className="field">
          <label htmlFor="bmp-resolution">Resolution (um/pixel)</label>
          <input
            id="bmp-resolution"
            type="number"
            min="0"
            step="any"
            value={umPerPx}
            onChange={(e) => setUmPerPx(e.target.value)}
          />
          {plan?.error && <p className="field-error">{plan.error}</p>}
        </div>
        <div className="field">
          <label htmlFor="bmp-polarity">Lane polarity</label>
          <select id="bmp-polarity" value={polarity} onChange={(e) => setPolarity(e.target.value as LanePolarity)}>
            <option value="lanes-black">Lanes black, dies white</option>
            <option value="lanes-white">Lanes white, dies black</option>
          </select>
        </div>
        {plan && plan.error === null && (
          <p className="bmp-plan">
            {plan.widthPx} x {plan.heightPx} px &mdash; {formatBytes(plan.fileSizeBytes)}
          </p>
        )}
        {plan?.warning && <p className="bmp-warning">{plan.warning}</p>}
        <button
          type="button"
          disabled={disabled || busy || !plan || plan.error !== null}
          onClick={() => void handleBmpExport()}
        >
          Export BMP
        </button>
      </fieldset>

      {status && <p className="export-status">{status}</p>}
    </div>
  );
}
