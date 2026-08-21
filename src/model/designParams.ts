/**
 * Design parameters for a dicing-lane layout, plus derived geometry. All
 * dimensions are in microns unless noted otherwise. Direct port of
 * dicing_lane_designer/dicing_lanes/models.py -- pure data + math, no I/O.
 */

export type CenterMode = 'die' | 'street';

export interface DesignParams {
  waferDiameterMm: number;
  dieWidthUm: number;
  dieHeightUm: number;
  streetWidthUm: number;
  /** What sits at the wafer origin. */
  centerMode: CenterMode;
  rows: number;
  columns: number;
  marginXUm: number;
  marginYUm: number;
}

export function waferDiameterUm(p: DesignParams): number {
  return p.waferDiameterMm * 1000;
}

export function waferRadiusUm(p: DesignParams): number {
  return waferDiameterUm(p) / 2;
}

export function dieCount(p: DesignParams): number {
  return p.rows * p.columns;
}

export function pitchX(p: DesignParams): number {
  return p.dieWidthUm + p.streetWidthUm;
}

export function pitchY(p: DesignParams): number {
  return p.dieHeightUm + p.streetWidthUm;
}

/** Width of the die array only, edge-to-edge (no margin). */
export function fieldWidth(p: DesignParams): number {
  return p.columns * p.dieWidthUm + (p.columns - 1) * p.streetWidthUm;
}

/** Height of the die array only, edge-to-edge (no margin). */
export function fieldHeight(p: DesignParams): number {
  return p.rows * p.dieHeightUm + (p.rows - 1) * p.streetWidthUm;
}

export function outerWidth(p: DesignParams): number {
  return fieldWidth(p) + 2 * p.marginXUm;
}

export function outerHeight(p: DesignParams): number {
  return fieldHeight(p) + 2 * p.marginYUm;
}

// The die array is centered on the wafer origin (0, 0) and built
// symmetrically about it (see geometry/autofit.ts), so it is always
// centered regardless of centerMode -- die-centered puts a die on the
// center line, street-centered puts a street on it.

export function fieldXMin(p: DesignParams): number {
  return -fieldWidth(p) / 2;
}

export function fieldYMin(p: DesignParams): number {
  return -fieldHeight(p) / 2;
}

export function outerXMin(p: DesignParams): number {
  return -outerWidth(p) / 2;
}

export function outerXMax(p: DesignParams): number {
  return outerWidth(p) / 2;
}

export function outerYMin(p: DesignParams): number {
  return -outerHeight(p) / 2;
}

export function outerYMax(p: DesignParams): number {
  return outerHeight(p) / 2;
}
