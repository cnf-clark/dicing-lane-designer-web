import { describe, expect, it } from 'vitest';
import type { Rect } from '../geometry/rect.ts';
import { rasterizeLanes, rowStrideBytes, type RasterWindow } from './raster.ts';

/** Renders a raster as one string per row, top row first, '#' = lane. */
function render(rects: Rect[], win: RasterWindow): string[] {
  const raster = rasterizeLanes(rects, win);
  const rows: string[] = [];
  for (let y = raster.heightPx - 1; y >= 0; y--) {
    let line = '';
    for (let x = 0; x < raster.widthPx; x++) {
      const byte = raster.data[y * raster.strideBytes + (x >> 3)];
      line += byte & (0x80 >> (x & 7)) ? '#' : '.';
    }
    rows.push(line);
  }
  return rows;
}

const win = (widthPx: number, heightPx: number, umPerPx = 1): RasterWindow => ({
  xMinUm: 0,
  yMinUm: 0,
  xMaxUm: widthPx * umPerPx,
  yMaxUm: heightPx * umPerPx,
  widthPx,
  heightPx,
  umPerPx,
});

describe('rowStrideBytes', () => {
  it('pads each row out to a 4-byte boundary', () => {
    expect(rowStrideBytes(1)).toBe(4);
    expect(rowStrideBytes(32)).toBe(4);
    expect(rowStrideBytes(33)).toBe(8);
    expect(rowStrideBytes(10024)).toBe(1256);
  });
});

describe('rasterizeLanes', () => {
  it('leaves an empty rectangle list all-die', () => {
    expect(render([], win(8, 2))).toEqual(['........', '........']);
  });

  it('places rectangles by pixel center, bottom-up', () => {
    // A 2um-wide bar up the left edge and a 1um-tall bar along the bottom.
    const rects: Rect[] = [
      { x0: 0, y0: 0, x1: 2, y1: 4 },
      { x0: 0, y0: 0, x1: 4, y1: 1 },
    ];
    expect(render(rects, win(4, 4))).toEqual(['##..', '##..', '##..', '####']);
  });

  it('rounds partially covered pixels by whether their center is inside', () => {
    // Covers x in [0, 2.6): pixel centers 0.5, 1.5, 2.5 are in; 3.5 is not.
    expect(render([{ x0: 0, y0: 0, x1: 2.6, y1: 1 }], win(4, 1))).toEqual(['###.']);
    // Covers x in [0, 2.4): centers 0.5 and 1.5 are in, 2.5 is not.
    expect(render([{ x0: 0, y0: 0, x1: 2.4, y1: 1 }], win(4, 1))).toEqual(['##..']);
  });

  it('spans byte boundaries correctly', () => {
    // Covers pixel columns 3..20 inclusive: 3 die, 18 lane, 3 die.
    expect(render([{ x0: 3, y0: 0, x1: 21, y1: 1 }], win(24, 1))).toEqual(['...##################...']);
  });

  it('extends rectangles flush with the far edge into the overhanging last pixel', () => {
    // 3.5 um of geometry at 1 um/px needs 4 pixels; the last one's center
    // (3.5) sits just outside, but the bar is flush with xMax so it claims it.
    const overhang: RasterWindow = { ...win(4, 1), xMaxUm: 3.5, yMaxUm: 1 };
    expect(render([{ x0: 0, y0: 0, x1: 3.5, y1: 1 }], overhang)).toEqual(['####']);
    // A rectangle that stops short of the far edge is still center-sampled.
    expect(render([{ x0: 0, y0: 0, x1: 2, y1: 1 }], overhang)).toEqual(['##..']);
  });

  it('drops rectangles that fall entirely outside the window', () => {
    expect(render([{ x0: -10, y0: 0, x1: -5, y1: 1 }], win(4, 1))).toEqual(['....']);
  });
});
