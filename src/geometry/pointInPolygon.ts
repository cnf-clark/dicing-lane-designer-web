import type { Point } from './point.ts';

/**
 * Standard ray-casting point-in-polygon test. `polygon` is an open ring
 * (first vertex not repeated at the end). Used against the exact wafer
 * outline polygon (geometry/waferOutline.ts) for preview shading -- unlike
 * the Python app's `wafer.contains()`, this handles the notch exactly
 * rather than ignoring it as "too small to matter at ASCII resolution".
 */
export function pointInPolygon(point: Point, polygon: Point[]): boolean {
  let inside = false;
  const n = polygon.length;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;
    const crosses = yi > point.y !== yj > point.y && point.x < ((xj - xi) * (point.y - yi)) / (yj - yi) + xi;
    if (crosses) inside = !inside;
  }
  return inside;
}
