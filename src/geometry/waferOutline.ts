/**
 * Wafer outline geometry (layer 2): a reference polygon showing how the die
 * grid lands on a real wafer, including standard flat/notch orientation
 * marks where applicable. Port of dicing_lane_designer/dicing_lanes/wafer.py,
 * but built by direct vertex construction instead of a boolean subtract (no
 * polygon-clipping library, consistent with geometry/lanes.ts).
 *
 * Flat/notch dimensions follow the same SEMI M1 approximations as the
 * Python app:
 *   - 100 mm: primary flat, 32.5 mm long
 *   - 150 mm: primary flat, 57.5 mm long
 *   - 200 mm: notch, 1.0 mm deep, 90 degree included angle
 * Any other (custom) diameter gets a plain circle with no flat/notch.
 */

import { formatG } from '../format.ts';
import type { Point } from './point.ts';

const CIRCLE_POINTS = 720;
const FLAT_LENGTH_MM: Record<number, number> = { 100: 32.5, 150: 57.5 };
const NOTCH_DEPTH_MM: Record<number, number> = { 200: 1.0 };
const NOTCH_INCLUDED_ANGLE_DEG = 90;

export function waferMarking(diameterMm: number): string {
  if (diameterMm in FLAT_LENGTH_MM) {
    return `primary flat, ${formatG(FLAT_LENGTH_MM[diameterMm])} mm`;
  }
  if (diameterMm in NOTCH_DEPTH_MM) {
    return `notch, ${formatG(NOTCH_DEPTH_MM[diameterMm])} mm deep`;
  }
  return 'plain circle (no standard flat/notch for this diameter)';
}

function circlePoint(radiusUm: number, thetaRad: number): Point {
  return { x: radiusUm * Math.cos(thetaRad), y: radiusUm * Math.sin(thetaRad) };
}

function normalizeAngle(thetaRad: number): number {
  const twoPi = 2 * Math.PI;
  return ((thetaRad % twoPi) + twoPi) % twoPi;
}

/**
 * Samples the full circle, but replaces the arc between `thetaLeft` and
 * `thetaRight` (0 <= thetaLeft < thetaRight < 2*pi, the "cut" region, which
 * must not straddle angle 0) with `insertedVertices` -- inserted exactly
 * once, at the point the sweep first crosses `thetaLeft`. Triggering on the
 * angle threshold (rather than "first excluded sample") keeps this correct
 * even when the cut is narrower than the sample spacing, e.g. the 200mm
 * notch is only ~1 degree wide against 0.5 degree samples.
 */
function buildCutOutline(radiusUm: number, thetaLeft: number, thetaRight: number, insertedVertices: Point[]): Point[] {
  const points: Point[] = [];
  let inserted = false;
  for (let k = 0; k < CIRCLE_POINTS; k++) {
    const theta = (2 * Math.PI * k) / CIRCLE_POINTS;
    if (theta > thetaLeft && !inserted) {
      points.push(...insertedVertices);
      inserted = true;
    }
    if (theta <= thetaLeft || theta >= thetaRight) {
      points.push(circlePoint(radiusUm, theta));
    }
  }
  return points;
}

function buildFlatCutOutline(radiusUm: number, flatLengthUm: number): Point[] {
  const halfLen = flatLengthUm / 2;
  const cutoffY = -Math.sqrt(radiusUm * radiusUm - halfLen * halfLen);
  const leftPoint: Point = { x: -halfLen, y: cutoffY };
  const rightPoint: Point = { x: halfLen, y: cutoffY };
  const thetaLeft = normalizeAngle(Math.atan2(leftPoint.y, leftPoint.x));
  const thetaRight = normalizeAngle(Math.atan2(rightPoint.y, rightPoint.x));
  return buildCutOutline(radiusUm, thetaLeft, thetaRight, [leftPoint, rightPoint]);
}

/** Root t in (0,1) of |apex + t*(corner-apex)| = radiusUm (apex inside the circle, corner outside it). */
function lineCircleCrossing(apex: Point, corner: Point, radiusUm: number): Point {
  const dx = corner.x - apex.x;
  const dy = corner.y - apex.y;
  const aDotD = apex.x * dx + apex.y * dy;
  const dSq = dx * dx + dy * dy;
  const aSq = apex.x * apex.x + apex.y * apex.y;
  const disc = aDotD * aDotD - dSq * (aSq - radiusUm * radiusUm);
  const t = (-aDotD + Math.sqrt(disc)) / dSq;
  return { x: apex.x + t * dx, y: apex.y + t * dy };
}

function buildNotchOutline(radiusUm: number, depthUm: number): Point[] {
  const halfWidth = depthUm * Math.tan(((NOTCH_INCLUDED_ANGLE_DEG / 2) * Math.PI) / 180);
  const apex: Point = { x: 0, y: -radiusUm + depthUm };
  const rightCorner: Point = { x: halfWidth, y: -radiusUm };
  // The apex is inside the circle and the base corners are outside it (the
  // notch triangle's base sits at y = -radius, which is only ON the circle
  // at x = 0), so the true cut boundary follows each slanted apex->corner
  // edge to where it crosses the circle, not to the raw corner points.
  const rightCrossing = lineCircleCrossing(apex, rightCorner, radiusUm);
  const leftCrossing: Point = { x: -rightCrossing.x, y: rightCrossing.y };

  const thetaLeft = normalizeAngle(Math.atan2(leftCrossing.y, leftCrossing.x));
  const thetaRight = normalizeAngle(Math.atan2(rightCrossing.y, rightCrossing.x));
  return buildCutOutline(radiusUm, thetaLeft, thetaRight, [leftCrossing, apex, rightCrossing]);
}

function buildPlainCircle(radiusUm: number): Point[] {
  const points: Point[] = [];
  for (let k = 0; k < CIRCLE_POINTS; k++) {
    points.push(circlePoint(radiusUm, (2 * Math.PI * k) / CIRCLE_POINTS));
  }
  return points;
}

/**
 * Wafer outline polygon (open ring -- the first vertex is not repeated at
 * the end), centered at the origin. Includes the standard flat (100/150mm)
 * or notch (200mm) orientation mark; other diameters get a plain circle.
 * Reused both to draw the outline and, via geometry/pointInPolygon.ts, as
 * the exact wafer-coverage test for the preview.
 */
export function buildWaferOutline(diameterUm: number, diameterMm: number): Point[] {
  const radiusUm = diameterUm / 2;
  if (diameterMm in FLAT_LENGTH_MM) {
    return buildFlatCutOutline(radiusUm, FLAT_LENGTH_MM[diameterMm] * 1000);
  }
  if (diameterMm in NOTCH_DEPTH_MM) {
    return buildNotchOutline(radiusUm, NOTCH_DEPTH_MM[diameterMm] * 1000);
  }
  return buildPlainCircle(radiusUm);
}
