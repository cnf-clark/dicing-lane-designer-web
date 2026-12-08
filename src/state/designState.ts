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

/**
 * Hard cap on grid size: at most this many dies per axis. Without it, a
 * tiny die/street on a large wafer asks for millions of dies per axis and
 * the rows x columns die array (rebuilt on every keystroke for the
 * preview) would freeze or OOM the tab. The cap is checked with a cheap
 * O(1) bound before fitGridToWafer runs, so even absurd pitches -- which
 * would make autofit's per-stripe loop spin for billions of iterations --
 * are rejected instantly. autofit.ts itself stays an unbounded, faithful
 * Python port.
 */
export const MAX_GRID_ROWS_COLS = 1000;

type NumericField = 'waferDiameterMm' | 'dieWidthUm' | 'dieHeightUm' | 'streetWidthUm';

export type FieldErrors = Partial<Record<NumericField, string>>;

export interface DesignState {
  errors: FieldErrors;
  /** Populated only once every field is valid and the grid fits the wafer. */
  params: DesignParams | null;
  fit: AutoFitResult | null;
  /** True when every field parses, but no die/street fits the wafer at all. */
  noFit: boolean;
  /** True when the grid would exceed MAX_GRID_ROWS_COLS dies on either axis. */
  gridTooLarge: boolean;
  waferOutline: Point[];
  laneRects: Rect[];
  ready: boolean;
}

const EMPTY_STATE: Omit<DesignState, 'errors'> = {
  params: null,
  fit: null,
  noFit: false,
  gridTooLarge: false,
  waferOutline: [],
  laneRects: [],
  ready: false,
};

function parsePositive(raw: string): number | null {
  // Strict parse: the whole (trimmed) string must be a number. parseFloat
  // would silently accept "10abc" as 10; Number() rejects anything that
  // isn't a complete numeric literal.
  const trimmed = raw.trim();
  if (trimmed === '') return null;
  const value = Number(trimmed);
  if (!Number.isFinite(value) || value <= 0) return null;
  return value;
}

/**
 * O(1) upper bound on how many dies fit along one axis: autofit's
 * per-stripe loop spins at most ~(diameter + die) / pitch times, so when
 * this bound is already over the cap the grid can be rejected without
 * running the fit at all -- keeping absurd pitches from hanging the tab.
 */
function maxAxisCount(diameterUm: number, dieSizeUm: number, streetWidthUm: number): number {
  return Math.floor((diameterUm + dieSizeUm) / (dieSizeUm + streetWidthUm)) + 2;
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

  const diameterUm = waferDiameterMm * 1000;
  if (
    maxAxisCount(diameterUm, dieWidthUm, streetWidthUm) > MAX_GRID_ROWS_COLS ||
    maxAxisCount(diameterUm, dieHeightUm, streetWidthUm) > MAX_GRID_ROWS_COLS
  ) {
    return { errors, ...EMPTY_STATE, gridTooLarge: true };
  }

  const fit = fitGridToWafer(diameterUm, dieWidthUm, dieHeightUm, streetWidthUm, inputs.centerMode);
  if (fit.columns === 0 || fit.rows === 0) {
    return { errors, ...EMPTY_STATE, fit, noFit: true };
  }
  // Safety net: maxAxisCount is a proven upper bound on the fit result, so
  // this is unreachable in practice -- but never build geometry for an
  // over-cap grid even if that bound is ever broken.
  if (fit.rows > MAX_GRID_ROWS_COLS || fit.columns > MAX_GRID_ROWS_COLS) {
    return { errors, ...EMPTY_STATE, fit, gridTooLarge: true };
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
    gridTooLarge: false,
    waferOutline: buildWaferOutline(waferDiameterUm(params), params.waferDiameterMm),
    laneRects: buildLaneRectangles(params),
    ready: true,
  };
}
