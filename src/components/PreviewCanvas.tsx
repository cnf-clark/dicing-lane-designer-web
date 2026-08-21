import { useEffect, useRef } from 'react';
import { buildDieRectangles } from '../geometry/dieGrid.ts';
import { pointInPolygon } from '../geometry/pointInPolygon.ts';
import type { Point } from '../geometry/point.ts';
import { outerXMax, outerXMin, outerYMax, outerYMin, type DesignParams } from '../model/designParams.ts';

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

    ctx.clearRect(0, 0, widthPx, heightPx);

    const xs = waferOutline.map((p) => p.x);
    const ys = waferOutline.map((p) => p.y);
    const minX = Math.min(outerXMin(params), ...xs);
    const maxX = Math.max(outerXMax(params), ...xs);
    const minY = Math.min(outerYMin(params), ...ys);
    const maxY = Math.max(outerYMax(params), ...ys);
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

    // Dies, shaded by whether their center lands on the wafer.
    for (const die of buildDieRectangles(params)) {
      const onWafer = pointInPolygon({ x: (die.x0 + die.x1) / 2, y: (die.y0 + die.y1) / 2 }, waferOutline);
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
