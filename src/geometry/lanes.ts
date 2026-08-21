/**
 * Dicing-lane (street) geometry as a set of non-overlapping axis-aligned
 * rectangles -- the layer-0 GDS export geometry.
 *
 * The Python app builds this as one boolean "outer rectangle minus every
 * die rectangle" operation (see geometry.py), producing a single merged
 * polygon set. This port instead tiles the same region directly: for each
 * of the `rows + 1` row-gaps (the two margins plus every inter-row street)
 * emit one full-width horizontal bar, then within each row's die-height
 * band emit `columns + 1` vertical bars (the two margins plus every
 * inter-column street) restricted to that band. Horizontal bars fully
 * cover their gap's y-range and vertical bars are height-restricted to the
 * die bands, so the two sets never overlap -- no boolean/clipping library
 * needed, and every element is a plain rectangle (5 points), so the GDSII
 * per-record vertex limit is never a concern. Same final silhouette as the
 * Python tool, decomposed into more (simpler) elements.
 *
 * Zero-thickness gaps (a flush margin, i.e. marginXUm/marginYUm === 0) are
 * skipped rather than emitted as degenerate zero-area rectangles.
 */

import {
  fieldXMin,
  fieldYMin,
  outerXMax,
  outerXMin,
  outerYMax,
  outerYMin,
  pitchX,
  pitchY,
  type DesignParams,
} from '../model/designParams.ts';
import type { Rect } from './rect.ts';

const EPS_UM = 1e-9;

/**
 * The `count + 1` gap intervals along one axis: before the first die,
 * between each consecutive pair, and after the last die.
 */
function axisGaps(count: number, dieSizeUm: number, pitchUm: number, fieldMinUm: number, outerMinUm: number, outerMaxUm: number): Array<[number, number]> {
  const gaps: Array<[number, number]> = [];
  let prevEnd = outerMinUm;
  for (let i = 0; i < count; i++) {
    const dieStart = fieldMinUm + i * pitchUm;
    gaps.push([prevEnd, dieStart]);
    prevEnd = dieStart + dieSizeUm;
  }
  gaps.push([prevEnd, outerMaxUm]);
  return gaps;
}

export function buildLaneRectangles(params: DesignParams): Rect[] {
  const rects: Rect[] = [];
  const xMin = outerXMin(params);
  const xMax = outerXMax(params);
  const yMin = outerYMin(params);
  const yMax = outerYMax(params);

  const xGaps = axisGaps(params.columns, params.dieWidthUm, pitchX(params), fieldXMin(params), xMin, xMax);
  const yGaps = axisGaps(params.rows, params.dieHeightUm, pitchY(params), fieldYMin(params), yMin, yMax);

  for (const [y0, y1] of yGaps) {
    if (y1 - y0 > EPS_UM) rects.push({ x0: xMin, y0, x1: xMax, y1 });
  }

  const fyMin = fieldYMin(params);
  const py = pitchY(params);
  for (let r = 0; r < params.rows; r++) {
    const y0 = fyMin + r * py;
    const y1 = y0 + params.dieHeightUm;
    for (const [x0, x1] of xGaps) {
      if (x1 - x0 > EPS_UM) rects.push({ x0, y0, x1, y1 });
    }
  }

  return rects;
}
