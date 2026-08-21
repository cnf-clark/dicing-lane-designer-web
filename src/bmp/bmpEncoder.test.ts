import { describe, expect, it } from 'vitest';
import { BMP_PIXEL_DATA_OFFSET, encodeBmp1Bit } from './bmpEncoder.ts';
import { rasterizeLanes, type Raster1Bit } from './raster.ts';

/** 8x2 raster with the bottom row all lane and the top row all die. */
function sampleRaster(): Raster1Bit {
  return rasterizeLanes([{ x0: 0, y0: 0, x1: 8, y1: 1 }], {
    xMinUm: 0,
    yMinUm: 0,
    xMaxUm: 8,
    yMaxUm: 2,
    widthPx: 8,
    heightPx: 2,
    umPerPx: 1,
  });
}

function view(bytes: Uint8Array<ArrayBuffer>): DataView {
  return new DataView(bytes.buffer);
}

describe('encodeBmp1Bit', () => {
  it('writes a well-formed 1-bit BITMAPINFOHEADER file', () => {
    const bytes = encodeBmp1Bit(sampleRaster(), { polarity: 'lanes-black', pixelsPerMeter: 100000 });
    const v = view(bytes);

    expect(String.fromCharCode(bytes[0], bytes[1])).toBe('BM');
    expect(v.getUint32(2, true)).toBe(bytes.length);
    expect(v.getUint32(10, true)).toBe(BMP_PIXEL_DATA_OFFSET);
    expect(v.getUint32(14, true)).toBe(40); // BITMAPINFOHEADER
    expect(v.getInt32(18, true)).toBe(8);
    expect(v.getInt32(22, true)).toBe(2); // positive => bottom-up
    expect(v.getUint16(26, true)).toBe(1); // planes
    expect(v.getUint16(28, true)).toBe(1); // bits per pixel
    expect(v.getUint32(30, true)).toBe(0); // BI_RGB
    expect(v.getUint32(34, true)).toBe(8); // 4-byte stride x 2 rows
    expect(v.getInt32(38, true)).toBe(100000);
    expect(v.getInt32(42, true)).toBe(100000);
    expect(v.getUint32(46, true)).toBe(2); // palette entries used
    expect(bytes.length).toBe(BMP_PIXEL_DATA_OFFSET + 8);
  });

  it('always writes the conventional black-then-white palette', () => {
    for (const polarity of ['lanes-black', 'lanes-white'] as const) {
      const bytes = encodeBmp1Bit(sampleRaster(), { polarity });
      expect([...bytes.slice(54, 62)]).toEqual([0, 0, 0, 0, 0xff, 0xff, 0xff, 0]);
    }
  });

  it('maps lane pixels to the requested color, bottom row first', () => {
    const off = BMP_PIXEL_DATA_OFFSET;

    // lanes-white: lane bits stay 1 (white), dies 0 (black).
    const white = encodeBmp1Bit(sampleRaster(), { polarity: 'lanes-white' });
    expect(white[off]).toBe(0xff); // bottom row: all lane
    expect(white[off + 4]).toBe(0x00); // top row: all die

    // lanes-black: the same raster, complemented.
    const black = encodeBmp1Bit(sampleRaster(), { polarity: 'lanes-black' });
    expect(black[off]).toBe(0x00);
    expect(black[off + 4]).toBe(0xff);
  });

  it('leaves the row padding matching the die (background) color', () => {
    // 8 pixels of image in a 4-byte row: bytes 1..3 are pad.
    const black = encodeBmp1Bit(sampleRaster(), { polarity: 'lanes-black' });
    expect([...black.slice(BMP_PIXEL_DATA_OFFSET + 1, BMP_PIXEL_DATA_OFFSET + 4)]).toEqual([0xff, 0xff, 0xff]);
  });

  it('rejects a degenerate image', () => {
    const empty: Raster1Bit = { widthPx: 0, heightPx: 0, strideBytes: 0, data: new Uint8Array(0) };
    expect(() => encodeBmp1Bit(empty, { polarity: 'lanes-black' })).toThrow(/at least 1x1/);
  });
});
