import { describe, expect, it } from 'vitest';
import { fieldHeight, fieldWidth, outerHeight, outerWidth, type DesignParams } from '../model/designParams.ts';
import { buildLaneRectangles } from './lanes.ts';
import type { Rect } from './rect.ts';

const EPS = 1e-6;

function rectsOverlap(a: Rect, b: Rect): boolean {
  const xOverlap = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
  const yOverlap = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
  return xOverlap > EPS && yOverlap > EPS;
}

function area(r: Rect): number {
  return (r.x1 - r.x0) * (r.y1 - r.y0);
}

/**
 * All overlapping pairs, checked in one pass and asserted once. Collecting
 * violations instead of calling expect() per pair keeps the pairwise sweep
 * cheap -- ~1M expect() calls dominated the suite's runtime.
 */
function overlappingPairs(rects: Rect[]): Array<[number, number]> {
  const violations: Array<[number, number]> = [];
  for (let i = 0; i < rects.length; i++) {
    for (let j = i + 1; j < rects.length; j++) {
      if (rectsOverlap(rects[i], rects[j])) violations.push([i, j]);
    }
  }
  return violations;
}

describe('buildLaneRectangles', () => {
  it('produces no overlapping rectangles, with margin on both axes', () => {
    const params: DesignParams = {
      waferDiameterMm: 100,
      dieWidthUm: 100,
      dieHeightUm: 80,
      streetWidthUm: 10,
      centerMode: 'die',
      rows: 3,
      columns: 2,
      marginXUm: 15,
      marginYUm: 20,
    };
    const rects = buildLaneRectangles(params);
    expect(overlappingPairs(rects)).toEqual([]);
  });

  it('exactly tiles outer-rect-minus-dies by total area, with margin', () => {
    const params: DesignParams = {
      waferDiameterMm: 100,
      dieWidthUm: 100,
      dieHeightUm: 80,
      streetWidthUm: 10,
      centerMode: 'street',
      rows: 3,
      columns: 2,
      marginXUm: 15,
      marginYUm: 20,
    };
    const rects = buildLaneRectangles(params);
    const totalLaneArea = rects.reduce((sum, r) => sum + area(r), 0);
    const dieArea = params.rows * params.columns * params.dieWidthUm * params.dieHeightUm;
    expect(totalLaneArea).toBeCloseTo(outerWidth(params) * outerHeight(params) - dieArea, 6);
  });

  it('matches the Python app output for a 100mm die-centered wafer (flush margins)', () => {
    const params: DesignParams = {
      waferDiameterMm: 100,
      dieWidthUm: 5000,
      dieHeightUm: 3000,
      streetWidthUm: 150,
      centerMode: 'die',
      rows: 33,
      columns: 21,
      marginXUm: 0,
      marginYUm: 0,
    };
    expect(fieldWidth(params)).toBe(outerWidth(params));
    expect(fieldHeight(params)).toBe(outerHeight(params));

    const rects = buildLaneRectangles(params);
    // Flush margins mean the outermost gap on each axis has zero thickness
    // and is skipped, so no degenerate rectangles should appear.
    for (const r of rects) {
      expect(r.x1 - r.x0).toBeGreaterThan(0);
      expect(r.y1 - r.y0).toBeGreaterThan(0);
    }

    const totalLaneArea = rects.reduce((sum, r) => sum + area(r), 0);
    const dieArea = params.rows * params.columns * params.dieWidthUm * params.dieHeightUm;
    expect(totalLaneArea).toBeCloseTo(outerWidth(params) * outerHeight(params) - dieArea, 6);

    expect(overlappingPairs(rects)).toEqual([]);
  });
});
