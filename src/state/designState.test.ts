import { describe, expect, it } from 'vitest';
import { computeDesignState, DEFAULT_INPUTS } from './designState.ts';

describe('computeDesignState', () => {
  it('is ready with sane defaults', () => {
    const state = computeDesignState(DEFAULT_INPUTS);
    expect(state.errors).toEqual({});
    expect(state.noFit).toBe(false);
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
});
