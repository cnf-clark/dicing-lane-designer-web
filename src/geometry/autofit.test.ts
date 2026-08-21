import { describe, expect, it } from 'vitest';
import { CENTER_DIE, CENTER_STREET, fitGridToWafer } from './autofit.ts';

// Regression fixtures captured from the live Python dicing_lane_designer
// app (dicing_lane_designer/dicing_lanes/autofit.py) in the same session
// this port was written in -- die 5000 x 3000 um, street 150 um unless
// noted otherwise.

describe('fitGridToWafer', () => {
  it('matches the Python app for a 100mm die-centered wafer', () => {
    const result = fitGridToWafer(100_000, 5000, 3000, 150, CENTER_DIE);
    expect(result).toEqual({ columns: 21, rows: 33, marginXUm: 0, marginYUm: 0 });
  });

  it.each([
    [150_000, CENTER_DIE, 31, 49],
    [200_000, CENTER_DIE, 39, 65],
    [12_345, CENTER_DIE, 3, 5],
    [100_000, CENTER_STREET, 20, 32],
    [150_000, CENTER_STREET, 30, 48],
    [200_000, CENTER_STREET, 40, 64],
    [12_345, CENTER_STREET, 4, 4],
  ])('matches the Python app for diameter=%dum centerMode=%s', (diameterUm, mode, columns, rows) => {
    const result = fitGridToWafer(diameterUm, 5000, 3000, 150, mode as typeof CENTER_DIE | typeof CENTER_STREET);
    expect(result.columns).toBe(columns);
    expect(result.rows).toBe(rows);
  });

  it('reports no fit when nothing (not even one street pair) fits', () => {
    const result = fitGridToWafer(100_000, 10, 10, 500_000, CENTER_STREET);
    expect(result.columns).toBe(0);
    expect(result.rows).toBe(0);
  });

  it('always keeps at least one die for die-centered mode, however large the die', () => {
    const result = fitGridToWafer(100_000, 500_000, 500_000, 150, CENTER_DIE);
    expect(result.columns).toBe(1);
    expect(result.rows).toBe(1);
  });
});
