/**
 * Auto-fit the die grid to a wafer: given die/street dimensions, a wafer
 * diameter, and whether the wafer center falls on a die or a street, compute
 * how many rows/columns are needed so every die (and every street) that has
 * even a small amount of overlap with the wafer is included.
 *
 * Direct port of dicing_lane_designer/dicing_lanes/autofit.py -- see that
 * module's docstring for the full derivation. Math summary: the array is
 * built symmetrically about the wafer origin (0, 0), either centered on a
 * die (die centers at 0, +-pitch, +-2*pitch, ...) or centered on a street
 * intersection (die centers at +-0.5*pitch, +-1.5*pitch, ...). A die/street
 * stripe at distance `center` from the origin along one axis is closest to
 * the origin along that axis at `nearEdge = max(0, center - dieSize/2)`.
 * The near-edge test is 1D per axis (optimistic: assumes best-case
 * alignment on the other axis), so the full rectangular rows x columns
 * array is always produced -- no per-die clipping happens here or anywhere
 * downstream.
 */

import type { CenterMode } from '../model/designParams.ts';

export const CENTER_DIE: CenterMode = 'die';
export const CENTER_STREET: CenterMode = 'street';

export interface AutoFitResult {
  columns: number;
  rows: number;
  marginXUm: number;
  marginYUm: number;
}

function effectiveRadius(radiusUm: number, streetWidthUm: number, centerMode: CenterMode): number {
  const s = centerMode === CENTER_DIE ? 0 : streetWidthUm / 2;
  if (radiusUm <= s) return 0;
  return Math.sqrt(radiusUm * radiusUm - s * s);
}

interface AxisFit {
  count: number;
  marginUm: number;
}

function fitAxis(
  pitchUm: number,
  dieSizeUm: number,
  streetWidthUm: number,
  reffUm: number,
  centerMode: CenterMode,
): AxisFit {
  let count: number;
  let lastFarEdge: number | null;
  let center: number;

  if (centerMode === CENTER_DIE) {
    count = 1;
    lastFarEdge = dieSizeUm / 2;
    center = pitchUm;
  } else {
    count = 0;
    lastFarEdge = null;
    center = pitchUm / 2;
  }

  let halfCount = 0;
  for (;;) {
    const nearEdge = Math.max(0, center - dieSizeUm / 2);
    if (nearEdge > reffUm) break;
    halfCount++;
    lastFarEdge = center + dieSizeUm / 2;
    center += pitchUm;
  }

  count += 2 * halfCount;
  if (lastFarEdge === null) return { count: 0, marginUm: 0 };
  const marginUm = lastFarEdge <= reffUm ? streetWidthUm : 0;
  return { count, marginUm };
}

export function fitGridToWafer(
  waferDiameterUm: number,
  dieWidthUm: number,
  dieHeightUm: number,
  streetWidthUm: number,
  centerMode: CenterMode,
): AutoFitResult {
  const radiusUm = waferDiameterUm / 2;
  const reffUm = effectiveRadius(radiusUm, streetWidthUm, centerMode);

  const pitchXUm = dieWidthUm + streetWidthUm;
  const pitchYUm = dieHeightUm + streetWidthUm;

  const { count: columns, marginUm: marginXUm } = fitAxis(pitchXUm, dieWidthUm, streetWidthUm, reffUm, centerMode);
  const { count: rows, marginUm: marginYUm } = fitAxis(pitchYUm, dieHeightUm, streetWidthUm, reffUm, centerMode);

  return { columns, rows, marginXUm, marginYUm };
}
