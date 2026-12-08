import { describe, expect, it } from 'vitest';
import { computeDesignState, DEFAULT_INPUTS } from './designState.ts';

describe('computeDesignState', () => {
  it('is ready with sane defaults', () => {
    const state = computeDesignState(DEFAULT_INPUTS);
    expect(state.errors).toEqual({});
    expect(state.noFit).toBe(false);
    expect(state.gridTooLarge).toBe(false);
    expect(state.ready).toBe(true);
    expect(state.params).not.toBeNull();
    expect(state.laneRects.length).toBeGreaterThan(0);
    expect(state.waferOutline.length).toBeGreaterThan(0);
  });

  it('matches the Python app for the reference 100mm scenario', () => {
    const state = computeDesignState({
      waferDiameterMm: '100',
      dieWidthUm: '5000',
      dieHeightUm: '3000',
      streetWidthUm: '150',
      centerMode: 'die',
      filename: 'x.gds',
    });
    expect(state.params).toMatchObject({ rows: 33, columns: 21, marginXUm: 0, marginYUm: 0 });
  });

  it('reports field errors instead of computing geometry for invalid input', () => {
    const state = computeDesignState({ ...DEFAULT_INPUTS, dieWidthUm: '0', streetWidthUm: 'abc' });
    expect(state.errors.dieWidthUm).toBeTruthy();
    expect(state.errors.streetWidthUm).toBeTruthy();
    expect(state.errors.dieHeightUm).toBeUndefined();
    expect(state.ready).toBe(false);
    expect(state.params).toBeNull();
  });

  it('rejects partially-numeric input like "10abc" instead of parsing the leading number', () => {
    const state = computeDesignState({ ...DEFAULT_INPUTS, dieWidthUm: '10abc', streetWidthUm: ' 70 ' });
    expect(state.errors.dieWidthUm).toBeTruthy();
    // Surrounding whitespace is still tolerated.
    expect(state.errors.streetWidthUm).toBeUndefined();
    expect(state.ready).toBe(false);
  });

  it('reports no-fit when every field is valid but nothing fits the wafer', () => {
    const state = computeDesignState({
      waferDiameterMm: '100',
      dieWidthUm: '10',
      dieHeightUm: '10',
      streetWidthUm: '500000',
      centerMode: 'street',
      filename: 'x.gds',
    });
    expect(state.errors).toEqual({});
    expect(state.noFit).toBe(true);
    expect(state.ready).toBe(false);
    expect(state.params).toBeNull();
  });

  it('rejects absurdly fine grids before running the fit', () => {
    // 300mm wafer with 100um dies on 10um streets: ~2700 per axis, over
    // the cap. Must be rejected without building any geometry.
    const state = computeDesignState({
      ...DEFAULT_INPUTS,
      waferDiameterMm: '300',
      dieWidthUm: '100',
      dieHeightUm: '100',
      streetWidthUm: '10',
    });
    expect(state.gridTooLarge).toBe(true);
    expect(state.ready).toBe(false);
    expect(state.params).toBeNull();
    expect(state.laneRects).toHaveLength(0);
    expect(state.waferOutline).toHaveLength(0);
  });

  it('still rejects sub-micron pitches that would stall the autofit loop', () => {
    // pitch ~1e-9 um: a per-stripe fit loop would spin ~10^14 times. The
    // O(1) bound must reject this instantly (this test would otherwise hang).
    const state = computeDesignState({
      ...DEFAULT_INPUTS,
      waferDiameterMm: '300',
      dieWidthUm: '1',
      dieHeightUm: '1',
      streetWidthUm: '0.000000001',
    });
    expect(state.gridTooLarge).toBe(true);
    expect(state.ready).toBe(false);
  });

  it('accepts large grids that stay under the cap', () => {
    // 100mm wafer, 150um dies on 50um streets: ~500 per axis, under the cap.
    const state = computeDesignState({
      ...DEFAULT_INPUTS,
      waferDiameterMm: '100',
      dieWidthUm: '150',
      dieHeightUm: '150',
      streetWidthUm: '50',
    });
    expect(state.gridTooLarge).toBe(false);
    expect(state.ready).toBe(true);
  });
});
