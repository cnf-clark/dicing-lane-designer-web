/**
 * Die array, centered on the wafer origin (0, 0). Direct port of
 * dicing_lane_designer/dicing_lanes/geometry.py's build_die_rectangles.
 *
 * Used only for the preview (shading where dies land) -- the GDS export
 * does not draw the dies themselves, only the lane geometry around them
 * (see geometry/lanes.ts). The full rows x columns array is always
 * returned with no per-die clipping to the wafer; see geometry/autofit.ts.
 */

import { fieldXMin, fieldYMin, pitchX, pitchY, type DesignParams } from '../model/designParams.ts';
import type { Rect } from './rect.ts';

export function buildDieRectangles(params: DesignParams): Rect[] {
  const rects: Rect[] = [];
  const xStart = fieldXMin(params);
  const yStart = fieldYMin(params);
  const px = pitchX(params);
  const py = pitchY(params);

  for (let r = 0; r < params.rows; r++) {
    const y0 = yStart + r * py;
    const y1 = y0 + params.dieHeightUm;
    for (let c = 0; c < params.columns; c++) {
      const x0 = xStart + c * px;
      const x1 = x0 + params.dieWidthUm;
      rects.push({ x0, y0, x1, y1 });
    }
  }

  return rects;
}
