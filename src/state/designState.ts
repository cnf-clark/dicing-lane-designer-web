/**
 * Reactive core of the single-page wizard: raw text inputs -> validated
 * numbers -> autofit -> DesignParams -> derived geometry, recomputed on
 * every change. Replaces the Python CLI's per-screen validate-then-advance
 * flow (ui.py's ask_float/ask_int loops and the no-fit retry loop) with a
 * single derivation that always reflects the current form state -- there's
 * no separate "prior values as defaults" bookkeeping to do, since editing
 * is just editing the current fields in place.
 */

import { fitGridToWafer, type AutoFitResult } from '../geometry/autofit.ts';
import { buildLaneRectangles } from '../geometry/lanes.ts';
import type { Point } from '../geometry/point.ts';
import type { Rect } from '../geometry/rect.ts';
import { buildWaferOutline } from '../geometry/waferOutline.ts';
import { waferDiameterUm, type CenterMode, type DesignParams } from '../model/designParams.ts';

export interface RawInputs {
  waferDiameterMm: string;
  dieWidthUm: string;
  dieHeightUm: string;
  streetWidthUm: string;
  centerMode: CenterMode;
  filename: string;
}

export const DEFAULT_INPUTS: RawInputs = {
  waferDiameterMm: '100',
  dieWidthUm: '5000',
  dieHeightUm: '5000',
  streetWidthUm: '100',
  centerMode: 'die',
  filename: 'dicing_lanes.gds',
};

export const WAFER_PRESETS_MM = [100, 150, 200] as const;

type NumericField = 'waferDiameterMm' | 'dieWidthUm' | 'dieHeightUm' | 'streetWidthUm';

export type FieldErrors = Partial<Record<NumericField, string>>;

export interface DesignState {
  errors: FieldErrors;
  /** Populated only once every field is valid and the grid fits the wafer. */
  params: DesignParams | null;
  fit: AutoFitResult | null;
  /** True when every field parses, but no die/street fits the wafer at all. */
  noFit: boolean;
  waferOutline: Point[];
  laneRects: Rect[];
  ready: boolean;
}

const EMPTY_STATE: Omit<DesignState, 'errors'> = {
  params: null,
  fit: null,
  noFit: false,
  waferOutline: [],
  laneRects: [],
  ready: false,
};

function parsePositive(raw: string): number | null {
  const value = Number.parseFloat(raw);
  if (!Number.isFinite(value) || value <= 0) return null;
  return value;
}

export function computeDesignState(inputs: RawInputs): DesignState {
  const errors: FieldErrors = {};
  const waferDiameterMm = parsePositive(inputs.waferDiameterMm);
  if (waferDiameterMm === null) errors.waferDiameterMm = 'Diameter must be greater than 0.';
  const dieWidthUm = parsePositive(inputs.dieWidthUm);
  if (dieWidthUm === null) errors.dieWidthUm = 'Value must be greater than 0.';
  const dieHeightUm = parsePositive(inputs.dieHeightUm);
  if (dieHeightUm === null) errors.dieHeightUm = 'Value must be greater than 0.';
  const streetWidthUm = parsePositive(inputs.streetWidthUm);
  if (streetWidthUm === null) errors.streetWidthUm = 'Value must be greater than 0.';

  if (waferDiameterMm === null || dieWidthUm === null || dieHeightUm === null || streetWidthUm === null) {
    return { errors, ...EMPTY_STATE };
  }

  const fit = fitGridToWafer(waferDiameterMm * 1000, dieWidthUm, dieHeightUm, streetWidthUm, inputs.centerMode);
  if (fit.columns === 0 || fit.rows === 0) {
    return { errors, ...EMPTY_STATE, fit, noFit: true };
  }

  const params: DesignParams = {
    waferDiameterMm,
    dieWidthUm,
    dieHeightUm,
    streetWidthUm,
    centerMode: inputs.centerMode,
    rows: fit.rows,
    columns: fit.columns,
    marginXUm: fit.marginXUm,
    marginYUm: fit.marginYUm,
  };

  return {
    errors,
    params,
    fit,
    noFit: false,
    waferOutline: buildWaferOutline(waferDiameterUm(params), params.waferDiameterMm),
    laneRects: buildLaneRectangles(params),
    ready: true,
  };
}
