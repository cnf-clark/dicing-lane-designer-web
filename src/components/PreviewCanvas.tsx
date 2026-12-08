import { useEffect, useRef } from 'react';
import { buildDieRectangles } from '../geometry/dieGrid.ts';
import { pointInPolygon } from '../geometry/pointInPolygon.ts';
import type { Point } from '../geometry/point.ts';
import { outerXMax, outerXMin, outerYMax, outerYMin, type DesignParams } from '../model/designParams.ts';

/** Squared distance from point (px, py) to the segment a->b. */
function distToSegmentSq(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  let t = lenSq > 0 ? ((px - ax) * dx + (py - ay) * dy) / lenSq : 0;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + t * dx - px;
  const cy = ay + t * dy - py;
  return cx * cx + cy * cy;
}

interface PreviewCanvasProps {
  params: DesignParams;
  waferOutline: Point[];
  widthPx?: number;
  heightPx?: number;
}

/**
 * Graphical replacement for ui.py's ASCII preview: draws the die grid
 * shaded by whether each die actually lands on the wafer (matching the
 * ASCII version's "blank if off-wafer" cue, but every die is still shown
 * in its slot -- the full rows x columns array is what actually gets
 * exported, see geometry/autofit.ts's docstring), the lane background, and
 * the exact wafer outline polygon (flat/notch included), with everything
 * outside it greyed out via an even-odd fill against the outline.
 */
export function PreviewCanvas({ params, waferOutline, widthPx = 560, heightPx = 560 }: PreviewCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    // HiDPI: back the canvas with device pixels and scale the context, so
    // the drawing is crisp on high-DPR displays. CSS (.preview-canvas)
    // controls the display size; the JSX width/height attributes are only
    // the first-paint values.
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(widthPx * dpr);
    canvas.height = Math.round(heightPx * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.clearRect(0, 0, widthPx, heightPx);

    // Bounds of everything drawn, via a single loop (no per-render array
    // allocations from map + spread).
    let minX = outerXMin(params);
    let maxX = outerXMax(params);
    let minY = outerYMin(params);
    let maxY = outerYMax(params);
    for (const p of waferOutline) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    const spanX = maxX - minX || 1;
    const spanY = maxY - minY || 1;
    const padding = 24;
    const scale = Math.min((widthPx - 2 * padding) / spanX, (heightPx - 2 * padding) / spanY);
    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;
    const toPx = (x: number, y: number): [number, number] => [
      widthPx / 2 + (x - centerX) * scale,
      heightPx / 2 - (y - centerY) * scale,
    ];

    // Lane background: the full field, showing through wherever a die isn't drawn.
    ctx.fillStyle = '#cbd5e1';
    const [fx0, fy0] = toPx(outerXMin(params), outerYMax(params));
    ctx.fillRect(fx0, fy0, (outerXMax(params) - outerXMin(params)) * scale, (outerYMax(params) - outerYMin(params)) * scale);

    // Radial bounds for the O(1) die pre-check below. rMinSq is the minimum
    // squared distance from the origin to the outline boundary over all
    // edges (not just vertices -- a flat's chord midpoint can be far closer
    // to the origin than the chord's endpoints, which sit on the circle),
    // so any die center with r <= rMinSq is definitely on the wafer;
    // rMaxSq is the maximum squared vertex distance (the wafer radius), so
    // any center beyond it is definitely off. Only centers in the boundary
    // band pay for the full ray-cast.
    let rMinSq = Infinity;
    let rMaxSq = 0;
    for (let i = 0; i < waferOutline.length; i++) {
      const a = waferOutline[i];
      const b = waferOutline[(i + 1) % waferOutline.length];
      const distSq = distToSegmentSq(0, 0, a.x, a.y, b.x, b.y);
      if (distSq < rMinSq) rMinSq = distSq;
      const aSq = a.x * a.x + a.y * a.y;
      if (aSq > rMaxSq) rMaxSq = aSq;
    }

    // Dies, shaded by whether their center lands on the wafer.
    for (const die of buildDieRectangles(params)) {
      const cx = (die.x0 + die.x1) / 2;
      const cy = (die.y0 + die.y1) / 2;
      const rSq = cx * cx + cy * cy;
      const onWafer =
        rSq <= rMinSq ? true : rSq > rMaxSq ? false : pointInPolygon({ x: cx, y: cy }, waferOutline);
      ctx.fillStyle = onWafer ? '#2563eb' : '#94a3b8';
      const [x0, y0] = toPx(die.x0, die.y1);
      ctx.fillRect(x0, y0, (die.x1 - die.x0) * scale, (die.y1 - die.y0) * scale);
    }

    if (waferOutline.length > 0) {
      const outlinePath = new Path2D();
      const [startX, startY] = toPx(waferOutline[0].x, waferOutline[0].y);
      outlinePath.moveTo(startX, startY);
      for (const p of waferOutline.slice(1)) {
        const [x, y] = toPx(p.x, p.y);
        outlinePath.lineTo(x, y);
      }
      outlinePath.closePath();

      // Grey out everything outside the exact wafer outline (flat/notch
      // included) via an even-odd fill against a full-canvas rectangle.
      const maskPath = new Path2D(outlinePath);
      maskPath.rect(0, 0, widthPx, heightPx);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
      ctx.fill(maskPath, 'evenodd');

      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.5;
      ctx.stroke(outlinePath);
    }
  }, [params, waferOutline, widthPx, heightPx]);

  return <canvas ref={canvasRef} width={widthPx} height={heightPx} className="preview-canvas" />;
}
