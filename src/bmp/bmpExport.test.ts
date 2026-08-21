import { describe, expect, it } from 'vitest';
import { buildDieRectangles } from '../geometry/dieGrid.ts';
import { pointInPolygon } from '../geometry/pointInPolygon.ts';
import { computeDesignState, DEFAULT_INPUTS } from '../state/designState.ts';
import { outerHeight, outerWidth, outerXMin, outerYMin } from '../model/designParams.ts';
import { BMP_PIXEL_DATA_OFFSET } from './bmpEncoder.ts';
import { buildBmpFile, formatBytes, MAX_BMP_BYTES, planBmpExport } from './bmpExport.ts';

function design(overrides: Partial<Record<string, string>> = {}) {
  const state = computeDesignState({ ...DEFAULT_INPUTS, ...overrides });
  if (!state.params) throw new Error('test design did not fit');
  return { params: state.params, laneRects: state.laneRects };
}

/** True when the pixel at (col, row) -- row 0 at the bottom -- is a lane pixel. */
function lanePixel(bytes: Uint8Array, strideBytes: number, col: number, row: number, invert: boolean): boolean {
  const byte = bytes[BMP_PIXEL_DATA_OFFSET + row * strideBytes + (col >> 3)];
  const bit = (byte & (0x80 >> (col & 7))) !== 0;
  return invert ? !bit : bit;
}

describe('planBmpExport', () => {
  it('sizes the image to the full outer rectangle', () => {
    const { params } = design();
    const plan = planBmpExport(params, '10');
    expect(plan.error).toBeNull();
    expect(plan.widthPx).toBe(Math.ceil(outerWidth(params) / 10));
    expect(plan.heightPx).toBe(Math.ceil(outerHeight(params) / 10));
    expect(plan.fileSizeBytes).toBe(BMP_PIXEL_DATA_OFFSET + plan.strideBytes * plan.heightPx);
  });

  it('does not add a spurious pixel when the extent divides exactly', () => {
    // 5000um dies + 100um streets, flush margins: an exact multiple of 100um.
    const { params } = design();
    expect(outerWidth(params) % 100).toBe(0);
    expect(planBmpExport(params, '100').widthPx).toBe(outerWidth(params) / 100);
  });

  it('rejects a non-positive or unparseable resolution', () => {
    const { params } = design();
    for (const raw of ['0', '-5', '', 'abc']) {
      expect(planBmpExport(params, raw).error).toMatch(/greater than 0/);
    }
  });

  it('refuses a resolution that would blow past the size limit', () => {
    const { params } = design();
    const plan = planBmpExport(params, '0.01');
    expect(plan.error).toMatch(/over the .* limit/);
    expect(plan.widthPx).toBe(0);
    expect(() => buildBmpFile({ params, laneRects: [], plan, polarity: 'lanes-black' })).toThrow();
  });

  it('warns when the streets are too thin to resolve', () => {
    const { params } = design(); // 100um streets
    expect(planBmpExport(params, '10').warning).toBeNull();
    expect(planBmpExport(params, '50').warning).toBeNull(); // exactly 2 px: the threshold
    expect(planBmpExport(params, '60').warning).toMatch(/Streets are 100 um wide/);
    expect(planBmpExport(params, '80').warning).toMatch(/50 um\/px or finer/);
  });
});

describe('buildBmpFile', () => {
  it('renders lanes and dies where the design puts them', () => {
    const { params, laneRects } = design();
    const plan = planBmpExport(params, '10');
    const bytes = buildBmpFile({ params, laneRects, plan, polarity: 'lanes-black' });

    // 'lanes-black' inverts, so a clear bit in the file is a lane pixel.
    const isLane = (xUm: number, yUm: number) =>
      lanePixel(
        bytes,
        plan.strideBytes,
        Math.floor((xUm - outerXMin(params)) / plan.umPerPx),
        Math.floor((yUm - outerYMin(params)) / plan.umPerPx),
        true,
      );

    // Every die center is a die pixel; every die's surrounding street is lane.
    for (const die of buildDieRectangles(params)) {
      expect(isLane((die.x0 + die.x1) / 2, (die.y0 + die.y1) / 2)).toBe(false);
    }
    const street = params.streetWidthUm / 2;
    for (const die of buildDieRectangles(params).slice(0, 20)) {
      expect(isLane(die.x1 + street, (die.y0 + die.y1) / 2)).toBe(true);
      expect(isLane((die.x0 + die.x1) / 2, die.y1 + street)).toBe(true);
    }
  });

  it('produces exactly complementary pixel data for the two polarities', () => {
    const { params, laneRects } = design({ dieWidthUm: '20000', dieHeightUm: '20000' });
    const plan = planBmpExport(params, '200');
    const black = buildBmpFile({ params, laneRects, plan, polarity: 'lanes-black' });
    const white = buildBmpFile({ params, laneRects, plan, polarity: 'lanes-white' });

    expect(black.length).toBe(white.length);
    expect([...black.slice(0, BMP_PIXEL_DATA_OFFSET)]).toEqual([...white.slice(0, BMP_PIXEL_DATA_OFFSET)]);
    for (let i = BMP_PIXEL_DATA_OFFSET; i < black.length; i++) {
      expect(black[i]).toBe(~white[i] & 0xff);
    }
  });

  it('covers the whole image: the outer border rows and columns are all lane', () => {
    // Default inputs auto-fit flush to the wafer edge (margin 0), which
    // puts dies in the image corners; this one gets a real margin street
    // all the way round, so the whole border must come out as lane.
    const { params, laneRects } = design({ dieWidthUm: '9000', dieHeightUm: '9000' });
    expect(params.marginXUm).toBeGreaterThan(0);
    expect(params.marginYUm).toBeGreaterThan(0);
    const plan = planBmpExport(params, '25');
    const bytes = buildBmpFile({ params, laneRects, plan, polarity: 'lanes-white' });

    for (let col = 0; col < plan.widthPx; col++) {
      expect(lanePixel(bytes, plan.strideBytes, col, 0, false)).toBe(true);
      expect(lanePixel(bytes, plan.strideBytes, col, plan.heightPx - 1, false)).toBe(true);
    }
    for (let row = 0; row < plan.heightPx; row++) {
      expect(lanePixel(bytes, plan.strideBytes, 0, row, false)).toBe(true);
      expect(lanePixel(bytes, plan.strideBytes, plan.widthPx - 1, row, false)).toBe(true);
    }
  });

  it('records the physical scale in the header', () => {
    const { params, laneRects } = design();
    const plan = planBmpExport(params, '10'); // 10 um/px => 100,000 px/m
    const bytes = buildBmpFile({ params, laneRects, plan, polarity: 'lanes-black' });
    expect(new DataView(bytes.buffer).getInt32(38, true)).toBe(100000);
  });

  it('ignores the wafer outline, which is a GDS-only annotation', () => {
    // The pattern runs edge to edge over the outer rectangle, so the die
    // grid out in the corners -- well off the wafer -- is rendered as
    // ordinary lane/die pattern rather than being masked away.
    const { params, laneRects } = design();
    const { waferOutline } = computeDesignState(DEFAULT_INPUTS);
    const cornerDie = buildDieRectangles(params)[0]; // bottom-left of the array
    const dieCenter = { x: (cornerDie.x0 + cornerDie.x1) / 2, y: (cornerDie.y0 + cornerDie.y1) / 2 };
    const streetPoint = { x: cornerDie.x1 + params.streetWidthUm / 2, y: dieCenter.y };
    expect(pointInPolygon(dieCenter, waferOutline)).toBe(false);
    expect(pointInPolygon(streetPoint, waferOutline)).toBe(false);

    const plan = planBmpExport(params, '10');
    const bytes = buildBmpFile({ params, laneRects, plan, polarity: 'lanes-white' });
    const at = (p: { x: number; y: number }) =>
      lanePixel(
        bytes,
        plan.strideBytes,
        Math.floor((p.x - outerXMin(params)) / plan.umPerPx),
        Math.floor((p.y - outerYMin(params)) / plan.umPerPx),
        false,
      );
    expect(at(dieCenter)).toBe(false);
    expect(at(streetPoint)).toBe(true);
  });
});

describe('formatBytes', () => {
  it('scales to a readable unit', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(2048)).toBe('2.0 KB');
    expect(formatBytes(13_200_000)).toBe('12.6 MB');
    expect(formatBytes(MAX_BMP_BYTES)).toBe('256.0 MB');
  });
});
