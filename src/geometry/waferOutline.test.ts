import { describe, expect, it } from 'vitest';
import { buildWaferOutline, waferMarking } from './waferOutline.ts';

describe('waferMarking', () => {
  it('matches the Python app labels', () => {
    expect(waferMarking(100)).toBe('primary flat, 32.5 mm');
    expect(waferMarking(150)).toBe('primary flat, 57.5 mm');
    expect(waferMarking(200)).toBe('notch, 1 mm deep');
    expect(waferMarking(125)).toBe('plain circle (no standard flat/notch for this diameter)');
  });
});

describe('buildWaferOutline', () => {
  it('builds a plain sampled circle for a custom diameter', () => {
    const radiusUm = 62_500; // 125mm diameter
    const outline = buildWaferOutline(125_000, 125);
    expect(outline.length).toBe(720);
    for (const p of outline) {
      expect(Math.hypot(p.x, p.y)).toBeCloseTo(radiusUm, 3);
    }
  });

  it('cuts a flat on a 100mm wafer with no vertex below the chord', () => {
    const diameterUm = 100_000;
    const radiusUm = diameterUm / 2;
    const flatLengthUm = 32.5 * 1000;
    const halfLen = flatLengthUm / 2;
    const cutoffY = -Math.sqrt(radiusUm ** 2 - halfLen ** 2);
    const outline = buildWaferOutline(diameterUm, 100);

    for (const p of outline) {
      expect(p.y).toBeGreaterThanOrEqual(cutoffY - 1e-6);
      expect(Math.hypot(p.x, p.y)).toBeLessThanOrEqual(radiusUm + 1e-6);
    }

    const hasLeft = outline.some((p) => Math.abs(p.x + halfLen) < 1e-6 && Math.abs(p.y - cutoffY) < 1e-6);
    const hasRight = outline.some((p) => Math.abs(p.x - halfLen) < 1e-6 && Math.abs(p.y - cutoffY) < 1e-6);
    expect(hasLeft).toBe(true);
    expect(hasRight).toBe(true);
  });

  it('cuts a notch on a 200mm wafer with the apex inside the circle', () => {
    const diameterUm = 200_000;
    const radiusUm = diameterUm / 2;
    const depthUm = 1000;
    const outline = buildWaferOutline(diameterUm, 200);

    // The apex sits near the *bottom* of the wafer (poking up slightly from
    // the edge at y = -radius), not the top -- this is the detail a sign
    // error in -radius + depth vs. radius - depth would get backwards.
    const hasApex = outline.some((p) => Math.abs(p.x) < 1e-6 && Math.abs(p.y - (-radiusUm + depthUm)) < 1e-6);
    expect(hasApex).toBe(true);

    for (const p of outline) {
      expect(Math.hypot(p.x, p.y)).toBeLessThanOrEqual(radiusUm + 1e-6);
    }

    // The notch (~1 degree wide) displaces only a handful of the 720 raw
    // circle samples -- total vertex count should barely move.
    expect(outline.length).toBeGreaterThan(700);
    expect(outline.length).toBeLessThanOrEqual(723);
  });

  it('has no consecutive-vertex jump larger than a couple mm for the notch (no stray long edge)', () => {
    // Direct check against the failure mode a misplaced apex/crossing point
    // causes: a stray edge stretching most of the way across the wafer
    // instead of a small local dimple. Unlike the flat (whose chord is a
    // genuinely long, intentional straight edge -- up to 32.5mm), the notch
    // is a ~1mm-deep, ~1-degree-wide dimple, so every edge near it should
    // stay in the same few-mm ballpark as the depth/half-width.
    const outline = buildWaferOutline(200_000, 200);
    for (let i = 0; i < outline.length; i++) {
      const a = outline[i];
      const b = outline[(i + 1) % outline.length];
      expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeLessThan(5000);
    }
  });
});
