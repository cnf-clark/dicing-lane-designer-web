import { describe, expect, it } from 'vitest';
import { encodeGdsReal8 } from './real8.ts';

/** Hand-written inverse of encodeGdsReal8, used only to independently check the math. */
function decodeGdsReal8(bytes: Uint8Array): number {
  const exponent = (bytes[0] & 0x7f) - 64;
  const negative = (bytes[0] & 0x80) !== 0;
  let mantissa = 0;
  for (let i = 1; i < 8; i++) {
    mantissa += bytes[i] / 256 ** i;
  }
  const value = mantissa * 16 ** exponent;
  return negative ? -value : value;
}

describe('encodeGdsReal8', () => {
  it('round-trips 0.001 (UNITS user-unit factor) within float tolerance', () => {
    const decoded = decodeGdsReal8(encodeGdsReal8(0.001));
    expect(decoded).toBeCloseTo(0.001, 12);
  });

  it('round-trips 1e-9 (UNITS meters-per-dbu factor) within float tolerance', () => {
    const decoded = decodeGdsReal8(encodeGdsReal8(1e-9));
    expect(decoded).toBeCloseTo(1e-9, 15);
  });

  it('round-trips 0.5 exactly (representable exactly in base 16)', () => {
    expect(decodeGdsReal8(encodeGdsReal8(0.5))).toBe(0.5);
  });

  it('round-trips 1 exactly', () => {
    expect(decodeGdsReal8(encodeGdsReal8(1))).toBe(1);
  });

  it('round-trips 16 exactly (exponent-only case)', () => {
    expect(decodeGdsReal8(encodeGdsReal8(16))).toBe(16);
  });

  it('produces an 8-byte array with the sign bit clear', () => {
    const bytes = encodeGdsReal8(3.14);
    expect(bytes).toHaveLength(8);
    expect(bytes[0] & 0x80).toBe(0);
  });

  it('throws for non-positive or non-finite values', () => {
    expect(() => encodeGdsReal8(0)).toThrow();
    expect(() => encodeGdsReal8(-1)).toThrow();
    expect(() => encodeGdsReal8(NaN)).toThrow();
    expect(() => encodeGdsReal8(Infinity)).toThrow();
  });
});
