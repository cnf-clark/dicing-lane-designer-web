import { formatG } from '../format.ts';
import { waferMarking } from '../geometry/waferOutline.ts';
import { dieCount, fieldHeight, fieldWidth, outerHeight, outerWidth, type DesignParams } from '../model/designParams.ts';

/** Port of ui.py's _grid_fit_note. */
function gridFitNote(params: DesignParams): string {
  const flushX = params.marginXUm === 0;
  const flushY = params.marginYUm === 0;
  if (flushX && flushY) return 'Auto-fit: outermost rows and columns reach right to the wafer edge.';
  if (flushX) return 'Auto-fit: outermost columns reach right to the wafer edge; rows get a margin street.';
  if (flushY) return 'Auto-fit: outermost rows reach right to the wafer edge; columns get a margin street.';
  return 'Auto-fit: outer streets extend one street-width past the wafer edge on all sides.';
}

interface DesignSummaryProps {
  params: DesignParams;
}

/** Port of ui.py's screen_confirm summary lines. */
export function DesignSummary({ params }: DesignSummaryProps) {
  const centerLabel = params.centerMode === 'die' ? 'a DIE' : 'a STREET (crosshair)';
  return (
    <div className="design-summary">
      <h2 className="section-title">Design summary</h2>
      <dl>
        <div>
          <dt>Wafer</dt>
          <dd>
            {formatG(params.waferDiameterMm)} mm ({waferMarking(params.waferDiameterMm)})
          </dd>
        </div>
        <div>
          <dt>Die size</dt>
          <dd>
            {formatG(params.dieWidthUm)} x {formatG(params.dieHeightUm)} um
          </dd>
        </div>
        <div>
          <dt>Street width</dt>
          <dd>{formatG(params.streetWidthUm)} um</dd>
        </div>
        <div>
          <dt>Wafer center is</dt>
          <dd>{centerLabel}</dd>
        </div>
        <div>
          <dt>Rows x Columns</dt>
          <dd>
            {params.rows} x {params.columns} ({dieCount(params)} die total, auto-fit)
          </dd>
        </div>
        <div>
          <dt>Auto margin</dt>
          <dd>
            {formatG(params.marginXUm)} um (X) / {formatG(params.marginYUm)} um (Y)
          </dd>
        </div>
        <div>
          <dt>Die field size</dt>
          <dd>
            {formatG(fieldWidth(params))} x {formatG(fieldHeight(params))} um
          </dd>
        </div>
        <div>
          <dt>Full outline</dt>
          <dd>
            {formatG(outerWidth(params))} x {formatG(outerHeight(params))} um (layer 0 dicing lanes, layer 2 wafer,
            cell TOP, 1nm grid)
          </dd>
        </div>
      </dl>
      <p className="grid-fit-note">{gridFitNote(params)}</p>
    </div>
  );
}
